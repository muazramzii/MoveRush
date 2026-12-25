using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using MoveRush.Network;
using MoveRush.Network.Http;
using MoveRush.Network.Runs;
using MoveRush.Simulation.CoinSprint;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>A finished run must reach the server once, whatever happens in between.</summary>
    public sealed class SubmissionOutboxTests
    {
        private TestClient game;
        private MemoryStore store;
        private List<RunVerdict> verdicts;

        [SetUp]
        public async Task Prepare()
        {
            game = await new TestClient().SignIn();
            store = new MemoryStore();
            verdicts = new List<RunVerdict>();
        }

        [Test]
        public async Task RunIsSentInTheFormOfTheApi()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Reply(200, Accepted("a"));
            await outbox.SendDueAsync(default);

            HttpCall call = game.Server.Calls.Single();
            Assert.That(call.Method + call.Path, Is.EqualTo("POST/api/v1/runs/a/finish"));
            var expected = JObject.Parse(@"{""ticket"":""ticket-a"",""ruleset_version"":1,""client_coins"":7,
                ""events"":[{""seq"":1,""tick"":0,""kind"":""pace_start""},{""seq"":2,""tick"":60,""kind"":""lane_left""},
                {""seq"":3,""tick"":60,""kind"":""jump""},{""seq"":4,""tick"":200,""kind"":""lane_right""},
                {""seq"":5,""tick"":300,""kind"":""slide""},{""seq"":6,""tick"":5999,""kind"":""pace_stop""}]}");
            Assert.That(JToken.DeepEquals(JObject.Parse(call.Body), expected), Is.True, call.Body);

            RunVerdict verdict = verdicts.Single();
            Assert.That(verdict.Kind, Is.EqualTo(VerdictKind.Accepted));
            Assert.That(verdict.Coins, Is.EqualTo(9), "the count of the server wins");
            Assert.That(verdict.Rank, Is.EqualTo(3));
            Assert.That(outbox.Runs, Is.Empty);
        }

        [Test]
        public async Task RunSurvivesARestartWithoutAConnection()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Fail();
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs.Count, Is.EqualTo(1));

            SubmissionOutbox next = Open();
            Assert.That(next.Runs.Single().Trace.Encode(), Is.EqualTo(Run("a").Trace.Encode()));
            game.Server.Reply(200, Accepted("a"));
            await next.SendDueAsync(default);
            Assert.That(verdicts.Single().Kind, Is.EqualTo(VerdictKind.Accepted));
            Assert.That(Open().Runs, Is.Empty);
        }

        [Test]
        public async Task PausesGrowUpToALimit()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            var pauses = new List<double>();
            for (int i = 0; i < 12; i++)
            {
                game.Server.Fail();
                await outbox.SendDueAsync(default);
                pauses.Add((outbox.NextAttempt.Value - game.Time.Now).TotalSeconds);
                await outbox.SendDueAsync(default);
                game.Time.Now = outbox.NextAttempt.Value;
            }

            Assert.That(game.Server.Calls.Count, Is.EqualTo(12), "nothing is sent before it is due");
            Assert.That(pauses[0], Is.InRange(1.5, 2));
            Assert.That(pauses[3], Is.InRange(12, 16));
            Assert.That(pauses[11], Is.InRange(45, 60));
        }

        [Test]
        public async Task AfterTheTicketEndedTheServerStillDecides()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Fail(FailureKind.Timeout);
            await outbox.SendDueAsync(default);
            game.Time.Pass(3600);
            game.Server.Reply(200, ScriptedServer.TokenAnswer(2)).Reply(200, Accepted("a"));
            await outbox.SendDueAsync(default);
            Assert.That(verdicts.Single().Kind, Is.EqualTo(VerdictKind.Accepted), "the answer was lost, not the run");
        }

        [TestCase(410, "run_expired", VerdictKind.Expired)]
        [TestCase(409, "run_already_finished", VerdictKind.Refused)]
        [TestCase(409, "update_required", VerdictKind.Refused)]
        [TestCase(403, "invalid_ticket", VerdictKind.Refused)]
        public async Task FinalAnswerRemovesTheRun(int status, string code, VerdictKind kind)
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Refuse(status, code);
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs, Is.Empty);
            Assert.That(verdicts.Single().Kind, Is.EqualTo(kind));
            Assert.That(verdicts.Single().Code, Is.EqualTo(code));
        }

        [TestCase(409, "run_too_early", null, 1.5)]
        [TestCase(429, "rate_limited", 30.0, 30)]
        [TestCase(503, "service_unavailable", 5.0, 5)]
        [TestCase(500, "internal_error", null, 1.5)]
        public async Task TemporaryAnswerKeepsTheRun(int status, string code, double? retryAfter, double least)
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Refuse(status, code, retryAfter);
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs.Single().LastCode, Is.EqualTo(code));
            Assert.That((outbox.NextAttempt.Value - game.Time.Now).TotalSeconds, Is.GreaterThanOrEqualTo(least));
            Assert.That(verdicts, Is.Empty);
        }

        [Test]
        public async Task HotelNetworkDoesNotDestroyARun()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Reply(403, "<html>Please sign in</html>");
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs.Count, Is.EqualTo(1));
        }

        [Test]
        public async Task OneTroubledRunDoesNotBlockTheOthers()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            outbox.Add(Run("b"));
            game.Server.Refuse(500, "internal_error").Reply(200, Accepted("b"));
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs.Single().Ticket.RunId, Is.EqualTo("a"));
            Assert.That(verdicts.Single().RunId, Is.EqualTo("b"));
        }

        [Test]
        public async Task WithoutAConnectionOnlyOneRunIsTried()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            outbox.Add(Run("b"));
            game.Server.Fail();
            await outbox.SendDueAsync(default);
            Assert.That(game.Server.Calls.Count, Is.EqualTo(1));
            Assert.That(outbox.NextAttempt, Is.GreaterThan(game.Time.Now), "or the game would try all the time");
        }

        [Test]
        public async Task RunsWaitForTheirOwnPlayer()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a", "somebody-else"));
            await outbox.SendDueAsync(default);
            Assert.That(outbox.NextAttempt, Is.Null);
            Assert.That(outbox.Runs.Count, Is.EqualTo(1));
            Assert.That(game.Server.Calls, Is.Empty);
        }

        [Test]
        public async Task LosingTheSignInIsNotTheFaultOfTheRun()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Refuse(401, "invalid_token").Refuse(401, "invalid_refresh_token");
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs.Single().Failures, Is.Zero);

            await game.SignIn();
            game.Server.Reply(200, Accepted("a"));
            await outbox.SendDueAsync(default);
            Assert.That(verdicts.Single().Kind, Is.EqualTo(VerdictKind.Accepted));
        }

        [Test]
        public async Task CallsAtTheSameTimeSendOnce()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            var answer = new TaskCompletionSource<HttpReply>();
            game.Server.Reply(_ => answer.Task);
            Task first = outbox.SendDueAsync(default);
            Task second = outbox.SendDueAsync(default);
            answer.SetResult(new HttpReply(200, Accepted("a")));
            await Task.WhenAll(first, second);
            Assert.That(verdicts.Count, Is.EqualTo(1));
            Assert.That(game.Server.Calls.Count, Is.EqualTo(1));
        }

        [Test]
        public async Task ChangingThePlayerStopsTheRest()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            outbox.Add(Run("b"));
            game.Server
                .Reply(async _ =>
                {
                    await game.Session.SignInAsync("other", "secret-password", default);
                    return new HttpReply(200, Accepted("a"));
                })
                .Reply(200, ScriptedServer.TokenAnswer(5).Replace("\"player\"", "\"other\""));
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs.Single().Ticket.RunId, Is.EqualTo("b"), "the other player would be refused");
            Assert.That(game.Server.Paths.Count(path => path.EndsWith("/finish")), Is.EqualTo(1));
        }

        [Test]
        public async Task RunIsReportedOnceEvenIfItWasDroppedMeanwhile()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Reply(_ =>
            {
                for (int i = 0; i < game.Settings.mostWaitingRuns; i++)
                {
                    outbox.Add(Run($"next{i}"));
                }

                return Task.FromResult(new HttpReply(200, Accepted("a")));
            }).Fail();
            await outbox.SendDueAsync(default);
            Assert.That(verdicts.Count(verdict => verdict.RunId == "a"), Is.EqualTo(1));
        }

        [Test]
        public async Task ThereIsNoHurryAfterTheTicketEnded()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Time.Pass(3600);
            game.Server.Reply(200, ScriptedServer.TokenAnswer(2, 100000));
            for (int i = 0; i < 12; i++)
            {
                game.Server.Fail();
                game.Time.Now = outbox.NextAttempt > game.Time.Now ? outbox.NextAttempt.Value : game.Time.Now;
                await outbox.SendDueAsync(default);
            }

            Assert.That((outbox.NextAttempt.Value - game.Time.Now).TotalSeconds, Is.InRange(450, 600));
        }

        [Test]
        public async Task RetryButtonSkipsThePause()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Fail().Reply(200, Accepted("a"));
            await outbox.SendDueAsync(default);
            outbox.RetryNow();
            await outbox.SendDueAsync(default);
            Assert.That(outbox.Runs, Is.Empty);
        }

        [Test]
        public async Task RunThatFinishesMeanwhileIsSentToo()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            var answer = new TaskCompletionSource<HttpReply>();
            game.Server.Reply(_ => answer.Task).Reply(200, Accepted("b"));
            Task first = outbox.SendDueAsync(default);
            outbox.Add(Run("b"));
            Task second = outbox.SendDueAsync(default);
            answer.SetResult(new HttpReply(200, Accepted("a")));
            await Task.WhenAll(first, second);
            Assert.That(outbox.Runs, Is.Empty);
        }

        [Test]
        public async Task JumpingClockDoesNotThrowRunsAway()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Time.Pass(game.Settings.keepRunsFor * 300);
            game.Server.Reply(200, ScriptedServer.TokenAnswer(2)).Reply(200, Accepted("a"));
            await outbox.SendDueAsync(default);
            Assert.That(verdicts.Single().Kind, Is.EqualTo(VerdictKind.Accepted));
        }

        [Test]
        public async Task OldRunIsGivenUpAfterItsLastAttempt()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Time.Pass(game.Settings.keepRunsFor + 1);
            game.Server.Reply(200, ScriptedServer.TokenAnswer(2)).Fail();
            await outbox.SendDueAsync(default);
            Assert.That(verdicts.Single().Code, Is.EqualTo("never_reached_server"));
        }

        [Test]
        public async Task RefusedFreshTokenIsNotTriedWithoutAPause()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a"));
            game.Server.Refuse(401, "invalid_token")
                .Reply(200, ScriptedServer.TokenAnswer(2)).Refuse(401, "invalid_token");
            await outbox.SendDueAsync(default);
            Assert.That(outbox.NextAttempt, Is.GreaterThan(game.Time.Now));
        }

        [Test]
        public async Task ForgottenRunsAreGivenUp()
        {
            SubmissionOutbox outbox = Open();
            outbox.Add(Run("a", "somebody-else"));
            game.Time.Pass(game.Settings.keepRunsFor + 1);
            await outbox.SendDueAsync(default);
            Assert.That(verdicts.Single().Code, Is.EqualTo("never_reached_server"));
            Assert.That(outbox.Runs, Is.Empty);
        }

        [Test]
        public void NumberOfWaitingRunsIsLimited()
        {
            SubmissionOutbox outbox = Open();
            for (int i = 0; i < game.Settings.mostWaitingRuns + 1; i++)
            {
                outbox.Add(Run($"run{i}"));
            }

            Assert.That(outbox.Runs.Count, Is.EqualTo(game.Settings.mostWaitingRuns));
            Assert.That(verdicts.Single().RunId, Is.EqualTo("run0"));
        }

        [TestCase("not json")]
        [TestCase("{\"version\":1,\"runs\":[{}]}")]
        [TestCase("{\"version\":1,\"runs\":[7]}")]
        [TestCase("{\"version\":99,\"runs\":[]}")]
        public void DamagedFileIsPutAside(string text)
        {
            store.Text = text;
            SubmissionOutbox outbox = Open();
            Assert.That(outbox.Runs, Is.Empty);
            Assert.That(outbox.StorageError, Is.Not.Null);
            Assert.That(store.Broken, Is.EqualTo(text));
        }

        [Test]
        public async Task FullDiskDoesNotLoseTheRunOfThisSession()
        {
            SubmissionOutbox outbox = Open();
            store.IsFull = true;
            outbox.Add(Run("a"));
            Assert.That(outbox.StorageError, Is.Not.Null);
            game.Server.Reply(200, Accepted("a"));
            await outbox.SendDueAsync(default);
            Assert.That(verdicts.Count, Is.EqualTo(1));
        }

        private static string Accepted(string id)
        {
            return $"{{\"run_id\":\"{id}\",\"status\":\"accepted\",\"reason\":null,\"coins\":9,\"score\":900,"
                + "\"best_combo\":4,\"rank\":3,\"personal_best\":true}";
        }

        private WaitingRun Run(string id, string player = "player")
        {
            var trace = new RunTrace();
            trace.TryAdd(0, RunCommand.PaceStart);
            trace.TryAdd(60, RunCommand.Left);
            trace.TryAdd(60, RunCommand.Jump);
            trace.TryAdd(200, RunCommand.Right);
            trace.TryAdd(300, RunCommand.Slide);
            trace.TryAdd(5999, RunCommand.PaceStop);
            var ticket = new RankedTicket(
                id, $"ticket-{id}", player, "week", 4294967295, game.Time.Now + TimeSpan.FromMinutes(28));
            return new WaitingRun(ticket, trace, 7, game.Time.Now);
        }

        private SubmissionOutbox Open()
        {
            var outbox = new SubmissionOutbox(
                game.Client, game.Session, store, game.Settings, game.Time, new Backoff(new Random(1)));
            outbox.Settled += verdicts.Add;
            return outbox;
        }
    }
}
