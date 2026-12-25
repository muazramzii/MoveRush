using System;
using System.Linq;
using System.Threading.Tasks;
using MoveRush.Network;
using MoveRush.Network.Runs;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>Asking for a ranked attempt.</summary>
    public sealed class RankedRunServiceTests
    {
        private const string Ticket = @"{""run_id"":""a"",""ticket"":""secret"",""division"":""motion"",
            ""issued_at"":""2020-01-01T00:00:00Z"",""expires_at"":""2020-01-01T00:30:00Z"",
            ""challenge"":{""id"":""week"",""ruleset_version"":1,""seed"":4294967295}}";

        [Test]
        public async Task TicketHoldsTheCourseAndIgnoresAWrongClock()
        {
            TestClient game = await new TestClient().SignIn();
            game.Server.Reply(201, Ticket);
            RankedTicket ticket = await Service(game).StartAsync(Division.MotionAssisted, default);
            Assert.That(ticket.Seed, Is.EqualTo(uint.MaxValue));
            Assert.That(ticket.PlayerId, Is.EqualTo("player"));
            Assert.That(ticket.Ends - game.Time.Now, Is.EqualTo(TimeSpan.FromMinutes(30)));

            JObject body = JObject.Parse(game.Server.Calls.Single().Body);
            Assert.That((string)body["division"], Is.EqualTo("motion_assisted"));
            Assert.That((int)body["ruleset_version"], Is.EqualTo(1));
            Assert.That((string)body["client_build"], Is.EqualTo("dev"));
        }

        [Test]
        public async Task ChallengeWithOtherRulesIsRefused()
        {
            TestClient game = await new TestClient().SignIn();
            game.Server.Reply(201, Ticket.Replace(@"""ruleset_version"":1", @"""ruleset_version"":2"));
            ApiException error = await TestClient.Failure(Service(game).StartAsync(Division.Motion, default));
            Assert.That(error.Code, Is.EqualTo("update_required"));
        }

        [Test]
        public async Task TicketsAreNotRequestedTwice()
        {
            TestClient game = await new TestClient().SignIn();
            game.Server.Fail(FailureKind.Timeout);
            await TestClient.Failure(Service(game).StartAsync(Division.Motion, default));
            Assert.That(game.Server.Calls.Count, Is.EqualTo(1));
        }

        [Test]
        public async Task SeedOutsideTheRangeIsNoCourse()
        {
            TestClient game = await new TestClient().SignIn();
            game.Server.Reply(201, Ticket.Replace("4294967295", "4294967296"));
            ApiException error = await TestClient.Failure(Service(game).StartAsync(Division.Motion, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.BadResponse));
        }

        private static RankedRunService Service(TestClient game)
        {
            var outbox = new SubmissionOutbox(
                game.Client, game.Session, new MemoryStore(), game.Settings, game.Time);
            return new RankedRunService(game.Client, game.Session, outbox, game.Settings, game.Time);
        }
    }
}
