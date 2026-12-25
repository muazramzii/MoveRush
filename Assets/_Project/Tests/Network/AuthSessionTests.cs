using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network;
using MoveRush.Network.Http;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>Signing in, renewing tokens once, and signing out.</summary>
    public sealed class AuthSessionTests
    {
        private static readonly ApiRequest Private = ApiRequest.Get("/me", true);

        [Test]
        public async Task SigningInKeepsTheTokensAndTellsTheGame()
        {
            var game = new TestClient();
            int changes = 0;
            game.Session.Changed += () => changes++;
            await game.SignIn();
            game.Server.Reply(200);
            await game.Client.SendAsync(Private, default);
            Assert.That(game.Session.IsSignedIn, Is.True);
            Assert.That(game.Session.DisplayName, Is.EqualTo("Runner"));
            Assert.That(game.Server.Calls.Single().AccessToken, Is.EqualTo("access1"));
            Assert.That(changes, Is.EqualTo(1));
        }

        [Test]
        public async Task RegisteringSendsWhatTheServerExpects()
        {
            var game = new TestClient();
            game.Server.Reply(201, ScriptedServer.TokenAnswer(1));
            await game.Session.RegisterAsync("name", "secret-password", "Runner", default);
            JObject body = JObject.Parse(game.Server.Calls.Single().Body);
            Assert.That(
                body.Properties().Select(item => item.Name),
                Is.EquivalentTo(new[] { "username", "password", "display_name" }));
            Assert.That(game.Server.Paths.Single(), Is.EqualTo("/api/v1/auth/register"));
        }

        [Test]
        public async Task WrongPasswordLeavesNobodySignedIn()
        {
            var game = new TestClient();
            game.Server.Refuse(401, "invalid_credentials");
            ApiException error = await TestClient.Failure(game.Session.SignInAsync("name", "wrong", default));
            Assert.That(error.Code, Is.EqualTo("invalid_credentials"));
            Assert.That(game.Session.IsSignedIn, Is.False);
        }

        [Test]
        public async Task PrivateRequestsNeedASignIn()
        {
            var game = new TestClient();
            ApiException error = await TestClient.Failure(game.Client.SendAsync(Private, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.SignedOut));
            Assert.That(game.Server.Calls, Is.Empty);
        }

        [Test]
        public async Task TokenIsRenewedBeforeItEnds()
        {
            TestClient game = await new TestClient().SignIn();
            game.Time.Pass(845);
            game.Server.Reply(200, ScriptedServer.TokenAnswer(2)).Reply(200);
            await game.Client.SendAsync(Private, default);
            Assert.That(game.Server.Calls[0].Body, Does.Contain("refresh1"));
            Assert.That(game.Server.Calls[0].AccessToken, Is.Null);
            Assert.That(game.Server.Calls[1].AccessToken, Is.EqualTo("access2"));
        }

        [Test]
        public async Task ManyRequestsShareOneRenewal()
        {
            TestClient game = await new TestClient().SignIn();
            game.Time.Pass(900);
            var answer = new TaskCompletionSource<HttpReply>();
            game.Server.Reply(_ => answer.Task);
            Task[] requests = Enumerable.Range(0, 5)
                .Select(_ => (Task)game.Client.SendAsync(Private, default)).ToArray();
            await Task.Delay(30);
            Assert.That(game.Server.Calls.Count, Is.EqualTo(1));

            for (int i = 0; i < 5; i++)
            {
                game.Server.Reply(200);
            }

            answer.SetResult(new HttpReply(200, ScriptedServer.TokenAnswer(2)));
            await Task.WhenAll(requests);
            Assert.That(game.Server.Paths.Count(path => path.EndsWith("/refresh")), Is.EqualTo(1));
        }

        [Test]
        public async Task CancellingOneRequestDoesNotStopTheRenewalOfTheOthers()
        {
            TestClient game = await new TestClient().SignIn();
            game.Time.Pass(900);
            var answer = new TaskCompletionSource<HttpReply>();
            game.Server.Reply(_ => answer.Task).Reply(200);
            using var stop = new CancellationTokenSource();
            Task stopped = game.Client.SendAsync(Private, stop.Token);
            Task other = game.Client.SendAsync(Private, default);
            stop.Cancel();
            Assert.That(async () => await stopped, Throws.InstanceOf<OperationCanceledException>());
            answer.SetResult(new HttpReply(200, ScriptedServer.TokenAnswer(2)));
            await other;
            Assert.That(game.Session.IsSignedIn, Is.True);
        }

        [Test]
        public async Task RefusedTokenIsRenewedAndTheRequestSentAgain()
        {
            TestClient game = await new TestClient().SignIn();
            game.Server.Refuse(401, "invalid_token").Reply(200, ScriptedServer.TokenAnswer(2)).Reply(200);
            await game.Client.SendAsync(Private, default);
            Assert.That(game.Server.Calls[2].AccessToken, Is.EqualTo("access2"));
        }

        [Test]
        public async Task TokenThatIsRefusedTwiceDoesNotLoop()
        {
            TestClient game = await new TestClient().SignIn();
            game.Server.Refuse(401, "invalid_token")
                .Reply(200, ScriptedServer.TokenAnswer(2)).Refuse(401, "invalid_token");
            ApiException error = await TestClient.Failure(game.Client.SendAsync(Private, default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.SignedOut));
            Assert.That(game.Server.Unused, Is.Zero);
        }

        [Test]
        public async Task EndedSessionSignsOut()
        {
            TestClient game = await new TestClient().SignIn();
            int changes = 0;
            game.Session.Changed += () => changes++;
            game.Time.Pass(900);
            game.Server.Refuse(401, "invalid_refresh_token");
            await TestClient.Failure(game.Client.SendAsync(Private, default));
            Assert.That(game.Session.IsSignedIn, Is.False);
            Assert.That(changes, Is.EqualTo(1));
        }

        [Test]
        public async Task LostConnectionDuringARenewalKeepsTheSignIn()
        {
            TestClient game = await new TestClient().SignIn();
            game.Time.Pass(900);
            game.Server.Fail();
            await TestClient.Failure(game.Client.SendAsync(Private, default));
            Assert.That(game.Session.IsSignedIn, Is.True);
            game.Server.Reply(200, ScriptedServer.TokenAnswer(2)).Reply(200);
            await game.Client.SendAsync(Private, default);
            Assert.That(game.Server.Calls.Last().AccessToken, Is.EqualTo("access2"));
        }

        [Test]
        public async Task LateRenewalDoesNotUndoSigningOut()
        {
            TestClient game = await new TestClient().SignIn();
            game.Time.Pass(900);
            var answer = new TaskCompletionSource<HttpReply>();
            game.Server.Reply(_ => answer.Task).Reply(204, string.Empty);
            Task request = game.Client.SendAsync(Private, default);
            await Task.Delay(30);
            await game.Session.SignOutAsync(default);
            answer.SetResult(new HttpReply(200, ScriptedServer.TokenAnswer(2)));
            ApiException error = await TestClient.Failure(request);
            Assert.That(error.Kind, Is.EqualTo(FailureKind.SignedOut));
            Assert.That(game.Session.IsSignedIn, Is.False);
        }

        [Test]
        public async Task SigningOutWorksWithoutAConnection()
        {
            TestClient game = await new TestClient().SignIn();
            game.Server.Fail();
            await game.Session.SignOutAsync(default);
            Assert.That(game.Session.IsSignedIn, Is.False);
            Assert.That(game.Session.PlayerId, Is.Null);
        }
    }
}
