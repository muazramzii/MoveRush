using System;
using MoveRush.Simulation.CoinSprint;
using NUnit.Framework;

namespace MoveRush.Tests.Simulation
{
    /// <summary>Real time, pauses and limits around the fixed rules.</summary>
    public sealed class CoinSprintSessionTests
    {
        /// <summary>The display rate must not change a result.</summary>
        [TestCase(30)]
        [TestCase(60)]
        [TestCase(144)]
        public void RunLastsTwoMinutesAtEveryFrameRate(int rate)
        {
            CoinSprintSession session = new CoinSprintSession(7);
            int frames = 0;
            while (!session.Run.IsFinished && frames < rate * 200)
            {
                session.Advance(1.0 / rate);
                frames++;
            }

            Assert.AreEqual(120, frames / (double)rate, 0.1);
            Assert.AreEqual(0, session.SecondsLeft, 1e-9);
        }

        /// <summary>Irregular frames and random keys must lead to the coins that a replay counts.</summary>
        [Test]
        public void TraceLeadsToTheSameCoins([Range(1, 20)] int seed)
        {
            Random random = new Random(seed);
            CoinSprintSession session = new CoinSprintSession((uint)seed);
            while (!session.Run.IsFinished)
            {
                session.SetMarching(random.Next(200) != 0);
                if (random.Next(30) == 0)
                {
                    session.Press((RunCommand)random.Next(1, 4));
                }

                session.SetDucking(random.Next(3) == 0);
                session.SetPaused(random.Next(40) == 0);
                session.Advance(random.NextDouble() * 0.05);
            }

            CoinSprintRun counted = session.Trace.Replay(new CoinSprintCourse((uint)seed));
            Assert.AreEqual(session.Run.Coins, counted.Coins);
            Assert.AreEqual(session.Run.DistanceMm, counted.DistanceMm);
            Assert.AreEqual(session.Run.IsCrashed, counted.IsCrashed);
            Assert.AreEqual(session.Run.Tick, counted.Tick);
        }

        /// <summary>A pause stops the clock and refuses commands.</summary>
        [Test]
        public void PauseStopsEverything()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            session.SetMarching(true);
            session.Advance(0.2);
            int tick = session.Run.Tick;
            session.SetPaused(true);
            Assert.AreEqual(60, session.PauseLeft, 1e-9);
            session.Advance(30);
            Assert.AreEqual(30, session.PauseLeft, 1e-9);
            Assert.IsFalse(session.Press(RunCommand.Left));
            Assert.AreEqual(tick, session.Run.Tick);
            Assert.AreEqual(1, session.Trace.Entries.Count);
            Assert.AreEqual(RankingIssue.None, session.Issue);
        }

        /// <summary>Many short pauses count like one long pause.</summary>
        [Test]
        public void LongPausesEndTheRankingButNotTheRun()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            for (int i = 0; i < 4; i++)
            {
                session.SetPaused(true);
                session.Advance(16);
                session.SetPaused(false);
                session.Advance(0.1);
            }

            Assert.AreEqual(RankingIssue.PausedTooLong, session.Issue);
            Assert.AreEqual(0, session.PauseLeft);
            Assert.IsTrue(session.Press(RunCommand.Left));
        }

        /// <summary>A computer that hangs does not play on without the player.</summary>
        [Test]
        public void HangingComputerSkipsNothing()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            session.SetMarching(true);
            session.Advance(20);
            Assert.LessOrEqual(session.Run.Tick, 13);
            session.Advance(double.NaN);
            session.Advance(-1);
            Assert.LessOrEqual(session.Run.Tick, 13);
            int tick = session.Run.Tick;
            session.Advance(0.1);
            Assert.Greater(session.Run.Tick, tick);
        }

        /// <summary>Changing the control matters only once the run is moving.</summary>
        [Test]
        public void ChangedControlEndsTheRanking()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            session.ReportInputChange();
            Assert.AreEqual(RankingIssue.None, session.Issue);
            session.Advance(0.1);
            session.ReportInputChange();
            Assert.AreEqual(RankingIssue.InputChanged, session.Issue);

            session.Advance(100);
            Assert.AreEqual(RankingIssue.InputChanged, session.Issue, "the first reason stays");
        }

        /// <summary>A command that cannot be written down must not take effect.</summary>
        [Test]
        public void CommandsBeyondTheLimitsAreNotApplied()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            for (int i = 0; i < 6; i++)
            {
                session.Press(RunCommand.PaceStop);
            }

            Assert.AreEqual(4, session.Trace.Entries.Count);
            Assert.IsFalse(session.Press(RunCommand.Left));
            Assert.AreEqual(CoinSprintRules.StartLane, session.Run.TargetLane);
            Assert.AreEqual(RankingIssue.None, session.Issue);

            for (int i = 0; i < 1000; i++)
            {
                session.Advance(0.0201);
                session.Press(RunCommand.Jump);
                session.Press(RunCommand.Slide);
            }

            Assert.AreEqual(RunTrace.MaxEntries, session.Trace.Entries.Count);
            Assert.AreEqual(RankingIssue.TooManyCommands, session.Issue);
        }

        /// <summary>Without room for more commands the run no longer counts, but it stays playable.</summary>
        [Test]
        public void FullTraceDoesNotTakeTheControlAway()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            while (session.Issue == RankingIssue.None)
            {
                session.Advance(0.0201);
                session.Press(RunCommand.PaceStop);
                session.Press(RunCommand.PaceStop);
            }

            Assert.IsFalse(session.Run.IsFinished);
            session.SetMarching(true);
            Assert.IsTrue(session.Run.IsPaceActive);
            Assert.AreEqual(RunTrace.MaxEntries, session.Trace.Entries.Count);
        }

        /// <summary>The clock and the commands stop with the hit.</summary>
        [Test]
        public void AHitStopsTheSession()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            session.SetMarching(true);
            while (!session.Run.IsFinished)
            {
                session.Advance(0.02);
            }

            Assert.IsTrue(session.Run.IsCrashed);
            double left = session.SecondsLeft;
            Assert.Greater(left, 60);
            session.Advance(5);
            Assert.AreEqual(left, session.SecondsLeft);
            Assert.IsFalse(session.Press(RunCommand.Jump));
            session.SetDucking(true);
            Assert.AreEqual(1, session.Trace.Entries.Count);
        }

        /// <summary>Standing up during a pause must not be forgotten.</summary>
        [Test]
        public void DuckingFollowsThePlayerAfterAPause()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            session.SetDucking(true);
            session.SetDucking(true);
            Assert.AreEqual(1, session.Trace.Entries.Count);
            session.SetPaused(true);
            session.SetDucking(false);
            Assert.IsTrue(session.Run.IsSliding);
            session.SetPaused(false);
            session.SetDucking(false);
            Assert.IsFalse(session.Run.IsSliding);
        }

        /// <summary>A computer that sleeps is a pause like any other.</summary>
        [Test]
        public void SleepingComputerCountsAsPause()
        {
            CoinSprintSession session = new CoinSprintSession(7);
            session.Advance(50);
            Assert.AreEqual(RankingIssue.None, session.Issue);
            session.Advance(50);
            Assert.AreEqual(RankingIssue.PausedTooLong, session.Issue);
        }
    }
}
