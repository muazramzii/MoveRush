using System;
using MoveRush.Simulation.CoinSprint;
using NUnit.Framework;

namespace MoveRush.Tests.Simulation
{
    /// <summary>Covers fairness, determinism and the clock of the competitive mode.</summary>
    public class CoinSprintTests
    {
        private const int SeedsToCheck = 1000;

        /// <summary>
        /// Proves a safe route by playing it. One free lane per row is not enough: the route has to
        /// be reachable with real lane, jump and slide timing, for every seed that is tried.
        /// </summary>
        [Test]
        public void EveryCourse_CanBeFinishedWithoutAHitAndWithEveryCoin()
        {
            for (uint seed = 0; seed < SeedsToCheck; seed++)
            {
                CoinSprintCourse course = new CoinSprintCourse(seed);
                CoinSprintRun run = CoursePilot.Guided(course, out _);

                int reachable = 0;
                while (course.Coins[reachable].DistanceMm <= run.DistanceMm)
                {
                    reachable++;
                }

                Assert.AreEqual(0, run.Hits, $"Seed {seed} forced a hit.");
                Assert.AreEqual(reachable, run.Coins, $"Seed {seed} placed a coin off the safe route.");
                Assert.Less(run.DistanceMm, CoinSprintRules.CourseLengthMm, "The course must outlast the clock.");
            }
        }

        /// <summary>
        /// A camera player answers late. The route has to survive 200 ms of detection delay on top of
        /// the decision; coins right after a lane change may be missed, a hit may not happen.
        /// </summary>
        [Test]
        [TestCase(5)]
        [TestCase(10)]
        public void EveryCourse_SurvivesDetectionDelay(int delayTicks)
        {
            for (uint seed = 0; seed < SeedsToCheck; seed++)
            {
                CoinSprintRun run = CoursePilot.Guided(new CoinSprintCourse(seed), out _, delayTicks);
                Assert.AreEqual(0, run.Hits, $"Seed {seed} forced a hit at {delayTicks} ticks of delay.");
            }
        }

        [Test]
        public void EveryCourse_RespectsTheSpacingAndActionLimits()
        {
            for (uint seed = 0; seed < SeedsToCheck; seed++)
            {
                CoinSprintCourse course = new CoinSprintCourse(seed);
                int actions = 0;

                for (int i = 0; i < course.Rows.Count; i++)
                {
                    CourseRow row = course.Rows[i];
                    HazardKind onRoute = row.Hazards[row.GuideLane];
                    Assert.AreNotEqual(HazardKind.Block, onRoute);

                    actions = onRoute == HazardKind.None ? 0 : actions + 1;
                    Assert.LessOrEqual(actions, CoinSprintRules.MaxConsecutiveActions);

                    if (i == 0)
                    {
                        continue;
                    }

                    CourseRow previous = course.Rows[i - 1];
                    int ticks = (row.DistanceMm - previous.DistanceMm) / CoinSprintRules.SpeedAt(previous.DistanceMm);
                    Assert.GreaterOrEqual(ticks, CoinSprintRules.MinRowTicks);
                    Assert.LessOrEqual(Math.Abs(row.GuideLane - previous.GuideLane), 1);
                }
            }
        }

        [Test]
        public void Replay_ReproducesTheLiveRunExactly()
        {
            CoinSprintCourse course = new CoinSprintCourse(2026);
            CoinSprintRun live = CoursePilot.Guided(course, out RunTrace trace);
            CoinSprintRun replay = trace.Replay(new CoinSprintCourse(2026));

            Assert.AreEqual(live.Coins, replay.Coins);
            Assert.AreEqual(live.DistanceMm, replay.DistanceMm);
            Assert.AreEqual(live.BestCombo, replay.BestCombo);
        }

        [Test]
        public void DifferentSeeds_GiveDifferentCourses()
        {
            Assert.AreNotEqual(new CoinSprintCourse(1).ComputeDigest(), new CoinSprintCourse(2).ComputeDigest());
        }

        /// <summary>Standing still must cost time: a pause that stretched the run would be an exploit.</summary>
        [Test]
        public void StandingStill_LosesDistanceButNeverExtendsTheClock()
        {
            RunTrace trace = new RunTrace();
            trace.TryAdd(0, RunCommand.PaceStart);
            trace.TryAdd(100, RunCommand.PaceStop);

            CoinSprintRun run = trace.Replay(new CoinSprintCourse(7));

            Assert.AreEqual(100 * 100, run.DistanceMm);
            Assert.AreEqual(CoinSprintRules.DurationTicks, run.Tick);
        }

        [Test]
        public void WithoutMarching_NothingIsCollected()
        {
            Assert.AreEqual(0, new RunTrace().Replay(new CoinSprintCourse(7)).Coins);
        }

        [Test]
        public void Run_IgnoresCommandsTheRulesDoNotAllow()
        {
            CoinSprintRun run = new CoinSprintRun(new CoinSprintCourse(1));
            run.Apply(RunCommand.Left);
            run.Apply(RunCommand.Left);
            Assert.AreEqual(0, run.TargetLane, "A lane change is locked until the previous one ends.");

            run.Apply(RunCommand.Jump);
            run.Apply(RunCommand.Slide);
            Assert.IsTrue(run.IsAirborne);
            Assert.IsFalse(run.IsSliding, "A jump and a slide must never overlap.");
        }

        [Test]
        public void Trace_RejectsMalformedInput()
        {
            RunTrace trace = new RunTrace();
            Assert.IsFalse(trace.TryAdd(-1, RunCommand.Jump));
            Assert.IsFalse(trace.TryAdd(CoinSprintRules.DurationTicks, RunCommand.Jump));
            Assert.IsFalse(trace.TryAdd(5, (RunCommand)99));

            for (int i = 0; i < RunTrace.MaxPerTick; i++)
            {
                Assert.IsTrue(trace.TryAdd(5, RunCommand.Jump));
            }

            Assert.IsFalse(trace.TryAdd(5, RunCommand.Jump), "A tick holds a bounded number of commands.");
            Assert.IsFalse(trace.TryAdd(4, RunCommand.Jump), "Time must not run backwards.");
        }

        /// <summary>A stored trace comes back unchanged.</summary>
        [Test]
        public void StoredTraceComesBack()
        {
            RunTrace trace = new RunTrace();
            trace.TryAdd(0, RunCommand.PaceStart);
            trace.TryAdd(5999, RunCommand.Slide);
            Assert.IsTrue(RunTrace.TryDecode(trace.Encode(), out RunTrace read));
            Assert.AreEqual(trace.Encode(), read.Encode());
            Assert.IsTrue(RunTrace.TryDecode(string.Empty, out read) && read.Entries.Count == 0);
        }

        /// <summary>A damaged trace is refused as a whole.</summary>
        [TestCase("5")]
        [TestCase("5:")]
        [TestCase(":3")]
        [TestCase("5:3,")]
        [TestCase("5:9")]
        [TestCase("-5:3")]
        [TestCase("6000:3")]
        [TestCase("7:3,5:3")]
        [TestCase("5: 3")]
        [TestCase("99999999999:3")]
        public void DamagedTraceIsRefused(string text)
        {
            Assert.IsFalse(RunTrace.TryDecode(text, out RunTrace trace));
            Assert.IsNull(trace);
        }
    }
}
