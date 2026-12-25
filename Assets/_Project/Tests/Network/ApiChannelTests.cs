using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>Repeating requests and telling failures apart.</summary>
    public sealed class ApiChannelTests
    {
        private static readonly ApiRequest Read = ApiRequest.Get("/challenges/current");
        private static readonly ApiRequest Change = ApiRequest.Post("/runs/start", new JObject(), false);

        [Test]
        public async Task ReadingIsRepeatedAfterALostConnection()
        {
            var game = new TestClient();
            game.Server.Fail().Fail().Reply(200, "{\"id\":\"week\"}");
            JObject answer = await game.Channel.SendAsync(Read, null, CancellationToken.None);
            Assert.That((string)answer["id"], Is.EqualTo("week"));
            Assert.That(game.Time.Pauses.Count, Is.EqualTo(2));
            Assert.That(game.Time.Pauses[1], Is.GreaterThan(game.Time.Pauses[0]));
        }

        [Test]
        public async Task NobodyWaitsForASecondTimeout()
        {
            var game = new TestClient();
            game.Server.Fail(FailureKind.Timeout);
            ApiException error = await TestClient.Failure(game.Channel.SendAsync(Read, null, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.Timeout));
            Assert.That(game.Server.Calls.Count, Is.EqualTo(1));
        }

        [Test]
        public async Task ReadingGivesUpAfterAFewAttempts()
        {
            var game = new TestClient();
            game.Server.Fail().Fail().Fail();
            ApiException error = await TestClient.Failure(game.Channel.SendAsync(Read, null, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.Offline));
            Assert.That(game.Server.Unused, Is.Zero);
        }

        [Test]
        public async Task ChangesAreSentOnce()
        {
            var game = new TestClient();
            game.Server.Fail(FailureKind.Timeout);
            ApiException error = await TestClient.Failure(game.Channel.SendAsync(Change, null, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.Timeout));
            Assert.That(game.Server.Calls.Count, Is.EqualTo(1));
        }

        [TestCase(503)]
        [TestCase(429)]
        public async Task ShortWaitingTimeOfTheServerIsKept(int status)
        {
            var game = new TestClient();
            game.Server.Refuse(status, "later", 2).Reply(200);
            await game.Channel.SendAsync(Read, null, default);
            Assert.That(game.Time.Pauses.Single(), Is.InRange(2.0, 2.5));
        }

        [Test]
        public async Task LongWaitingTimeIsReportedInsteadOfWaitedFor()
        {
            var game = new TestClient();
            game.Server.Refuse(429, "rate_limited", 40);
            ApiException error = await TestClient.Failure(game.Channel.SendAsync(Read, null, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.RateLimited));
            Assert.That(error.RetryAfter?.TotalSeconds, Is.EqualTo(40));
            Assert.That(game.Time.Pauses, Is.Empty);
        }

        [TestCase(401, "invalid_token", FailureKind.SignedOut)]
        [TestCase(403, "invalid_ticket", FailureKind.Refused)]
        [TestCase(404, "run_not_found", FailureKind.Refused)]
        [TestCase(409, "update_required", FailureKind.Refused)]
        [TestCase(410, "run_expired", FailureKind.Refused)]
        [TestCase(422, "validation_error", FailureKind.Refused)]
        public async Task DecisionsOfTheServerAreFinal(int status, string code, FailureKind kind)
        {
            var game = new TestClient();
            game.Server.Refuse(status, code);
            ApiException error = await TestClient.Failure(game.Channel.SendAsync(Read, null, default));
            Assert.That(error.Kind, Is.EqualTo(kind));
            Assert.That(error.IsTemporary, Is.False);
            Assert.That(error.Code, Is.EqualTo(code));
            Assert.That(error.Status, Is.EqualTo(status));
            Assert.That(error.RequestId, Is.EqualTo("r1"));
        }

        [TestCase(200, "<html>Sign in to the hotel network</html>")]
        [TestCase(200, "[1]")]
        [TestCase(200, "")]
        [TestCase(302, "")]
        [TestCase(401, "<html>Proxy</html>")]
        [TestCase(403, "{\"error\":\"forbidden\"}")]
        [TestCase(404, "{\"detail\":\"Not Found\"}")]
        public async Task AnswersOfOthersAreNoDecision(int status, string body)
        {
            var game = new TestClient();
            game.Server.Reply(status, body);
            ApiException error = await TestClient.Failure(game.Channel.SendAsync(Change, null, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.BadResponse));
            Assert.That(error.IsTemporary, Is.True);
        }

        [Test]
        public async Task EmptyAnswerIsFineWhenAnnounced()
        {
            var game = new TestClient();
            game.Server.Reply(204, string.Empty);
            Assert.That(await game.Channel.SendAsync(Change, null, default), Is.Empty);
        }

        [Test]
        public async Task DeepNestingIsRefused()
        {
            var game = new TestClient();
            string deep = string.Concat(Enumerable.Repeat("{\"a\":", 500)) + "1" + new string('}', 500);
            game.Server.Reply(200, deep);
            ApiException error = await TestClient.Failure(game.Channel.SendAsync(Change, null, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.BadResponse));
        }

        [Test]
        public void CancellingStopsTheRepeats()
        {
            var game = new TestClient();
            using var stop = new CancellationTokenSource();
            game.Server.Reply(_ =>
            {
                stop.Cancel();
                throw new ApiException(FailureKind.Offline, "test");
            });
            Assert.That(
                async () => await game.Channel.SendAsync(Read, null, stop.Token),
                Throws.InstanceOf<System.OperationCanceledException>());
            Assert.That(game.Server.Calls.Count, Is.EqualTo(1));
        }

        [Test]
        public async Task LogsHoldNothingPrivate()
        {
            var game = new TestClient();
            var records = new List<ApiCallRecord>();
            game.Channel.Completed += records.Add;
            await game.SignIn();
            game.Server.Refuse(403, "invalid_ticket");
            var body = new JObject { ["ticket"] = "secret-ticket" };
            await TestClient.Failure(
                game.Client.SendAsync(ApiRequest.Post("/runs/7/finish?cursor=secret-cursor", body, true), default));

            string log = string.Join("\n", records);
            Assert.That(log, Does.Contain("POST /api/v1/runs/7/finish #1"));
            Assert.That(log, Does.Contain("Refused invalid_ticket r1"));
            Assert.That(log, Does.Not.Contain("secret"));
            Assert.That(log, Does.Not.Contain("access1"));
            Assert.That(log, Does.Not.Contain("refresh1"));
        }
    }
}
