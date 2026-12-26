using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network;
using MoveRush.Network.Auth;
using MoveRush.Network.Boards;
using MoveRush.Network.Http;
using MoveRush.Network.Runs;
using MoveRush.Simulation.CoinSprint;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>
    /// The client against a running server. Skipped unless MOVERUSH_TEST_SERVER holds its address.
    /// The ranked run takes two minutes, because the server checks the clock.
    /// </summary>
    [Category("LiveServer")]
    public sealed class LiveServerTests
    {
        private readonly string password = Guid.NewGuid().ToString("N");

        private NetworkSettings settings;
        private Switch line;
        private AuthSession session;
        private ApiClient client;
        private MemoryStore store;
        private List<RunVerdict> verdicts;

        [SetUp]
        public async Task Register()
        {
            string address = Environment.GetEnvironmentVariable("MOVERUSH_TEST_SERVER");
            if (string.IsNullOrEmpty(address))
            {
                Assert.Ignore("MOVERUSH_TEST_SERVER is not set.");
            }

            settings = new NetworkSettings { serverAddress = address, clientBuild = "live-test" };
            line = new Switch(new HttpClientTransport(settings));
            store = new MemoryStore();
            verdicts = new List<RunVerdict>();
            var time = new SystemNetworkTime();
            var channel = new ApiChannel(line, settings, time);
            session = new AuthSession(channel, settings, time);
            client = new ApiClient(channel, session);
            string name = "live" + Guid.NewGuid().ToString("N").Substring(0, 10);
            await session.RegisterAsync(name, password, name, default);
        }

        [TearDown]
        public async Task RemoveAccount()
        {
            if (session == null || !session.IsSignedIn)
            {
                return;
            }

            line.IsOpen = true;
            string token = await session.GetAccessTokenAsync(null, default);
            string body = new JObject { ["password"] = password }.ToString();
            HttpReply reply = await line.SendAsync(new HttpCall("DELETE", "/api/v1/me/data", body, token), default);
            Assert.That(reply.Status, Is.EqualTo(204));
        }

        [Test]
        public async Task RankedRunIsCountedTheSameAndSurvivesALostConnection()
        {
            SubmissionOutbox outbox = OpenOutbox();
            RankedTicket ticket = await OpenRuns(outbox).StartAsync(Division.Keyboard, default);
            RunTrace trace = RandomRun(ticket.Seed);
            CoinSprintRun played = trace.Replay(new CoinSprintCourse(ticket.Seed));

            await OpenRuns(outbox).FinishAsync(ticket, trace, played.Coins, default);
            Assert.That(outbox.Runs.Single().LastCode, Is.EqualTo("run_too_early"));

            await Task.Delay(TimeSpan.FromSeconds((played.Tick / (double)CoinSprintRules.TickRate) + 1));
            line.IsOpen = false;
            outbox.RetryNow();
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs.Single().LastCode, Is.EqualTo("offline"));

            // The answer to this attempt gets lost, although the server has counted the run.
            line.IsOpen = true;
            line.LosesAnswers = true;
            outbox.RetryNow();
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs.Count, Is.EqualTo(1));

            line.LosesAnswers = false;
            SubmissionOutbox restarted = OpenOutbox();
            await restarted.SendDueAsync(default);
            RunVerdict verdict = verdicts.Single();
            Assert.That(verdict.Kind, Is.EqualTo(VerdictKind.Accepted));
            Assert.That(verdict.Coins, Is.EqualTo(played.Coins));
            Assert.That(verdict.BestCombo, Is.EqualTo(played.Cleared));
            Assert.That(verdict.IsPersonalBest, Is.True);
            TestContext.Out.WriteLine($"{verdict.Coins} coins, combo {verdict.BestCombo}, rank {verdict.Rank}");

            JObject history = await client.SendAsync(ApiRequest.Get("/me/runs", true), default);
            Assert.That(Json.List(history, "items").Count, Is.EqualTo(1), "sent four times, counted once");

            var query = new BoardQuery(Division.Keyboard);
            var boards = new LeaderboardService(client, new MemoryStore(), settings, new SystemNetworkTime());
            BoardStanding standing = await boards.GetStandingAsync(query, default);
            Assert.That(standing.Me.Rank, Is.EqualTo(verdict.Rank));
            Assert.That(standing.Me.DisplayName, Is.EqualTo(session.DisplayName));
            Assert.That((await boards.GetPageAsync(query, default)).IsStale, Is.False);

            line.IsOpen = false;
            settings.firstPause = 0.01f;
            Assert.That((await boards.GetPageAsync(query, default)).IsStale, Is.True);
        }

        [Test]
        public async Task ManyRequestsRenewTheTokenOnce()
        {
            // Every token counts as too old, so each batch of requests has to renew it.
            settings.renewBefore = 100000f;
            string first = session.PlayerId;
            for (int batch = 0; batch < 2; batch++)
            {
                await Task.WhenAll(Enumerable.Range(0, 6)
                    .Select(_ => client.SendAsync(ApiRequest.Get("/me", true), default)));
            }

            settings.renewBefore = 60f;
            Assert.That(session.IsSignedIn, Is.True, "using a refresh token twice would end the session");
            Assert.That(session.PlayerId, Is.EqualTo(first));
        }

        [Test]
        public async Task ErrorsOfTheServerAreUnderstood()
        {
            SubmissionOutbox outbox = OpenOutbox();
            var foreign = new RankedTicket(
                Guid.NewGuid().ToString(), "none", session.PlayerId, "week", 1, DateTimeOffset.UtcNow);
            outbox.Add(new WaitingRun(foreign, new RunTrace(), 0, DateTimeOffset.UtcNow));
            await outbox.SendDueAsync(default);
            Assert.That(verdicts.Single().Code, Is.EqualTo("run_not_found"));

            ApiException wrong = await TestClient.Failure(session.SignInAsync("nobody_here", "wrong-password", default));
            Assert.That(wrong.Kind, Is.EqualTo(FailureKind.SignedOut));
            Assert.That(wrong.RequestId, Is.Not.Null);
            Assert.That(session.IsSignedIn, Is.True, "a failed attempt does not sign out");
        }

        /// <summary>Tries until the runner collects something, because a run without coins has no rank.</summary>
        private static RunTrace RandomRun(uint seed)
        {
            var course = new CoinSprintCourse(seed);
            var random = new Random((int)(seed & 0x7FFFFFFF));
            for (int attempt = 0; attempt < 1000; attempt++)
            {
                var trace = new RunTrace();
                trace.TryAdd(0, RunCommand.PaceStart);
                for (int tick = 40; tick < trace.Replay(course).Tick; tick += 45)
                {
                    trace.TryAdd(tick, (RunCommand)random.Next((int)RunCommand.Left, (int)RunCommand.Slide + 1));
                }

                if (trace.Replay(course).Coins > 0)
                {
                    return trace;
                }
            }

            throw new InvalidOperationException($"No run on course {seed} collects a coin.");
        }

        private SubmissionOutbox OpenOutbox()
        {
            var outbox = new SubmissionOutbox(client, session, store, settings, new SystemNetworkTime());
            outbox.Settled += verdicts.Add;
            return outbox;
        }

        private RankedRunService OpenRuns(SubmissionOutbox outbox)
        {
            return new RankedRunService(client, session, outbox, settings, new SystemNetworkTime());
        }

        /// <summary>A cable that can be pulled, before the request or before the answer.</summary>
        private sealed class Switch : IHttpTransport
        {
            private readonly IHttpTransport inner;

            public Switch(IHttpTransport inner)
            {
                this.inner = inner;
            }

            public bool IsOpen { get; set; } = true;

            public bool LosesAnswers { get; set; }

            public async Task<HttpReply> SendAsync(HttpCall call, CancellationToken cancel)
            {
                HttpReply reply = IsOpen ? await inner.SendAsync(call, cancel) : null;
                return reply == null || LosesAnswers
                    ? throw new ApiException(FailureKind.Offline, "offline")
                    : reply;
            }
        }
    }
}
