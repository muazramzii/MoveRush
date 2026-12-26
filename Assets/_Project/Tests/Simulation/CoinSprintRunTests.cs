using System.Linq;
using MoveRush.Simulation.CoinSprint;
using NUnit.Framework;

namespace MoveRush.Tests.Simulation
{
    /// <summary>Single movements and the hit that ends a run.</summary>
    public sealed class CoinSprintRunTests
    {
        /// <summary>Every kind of obstacle has to be fatal, at the lowest and at the highest speed.</summary>
        [Test]
        public void TheFirstHitEndsTheRunAtEverySpeed(
            [Values(HazardKind.Block, HazardKind.Low, HazardKind.High)] HazardKind kind,
            [Values(100, 110, 120, 130)] int speed)
        {
            CoinSprintRun run = RunInto(kind, speed, out CoinSprintCourse course, out int row);
            Assert.IsTrue(run.IsCrashed, "the runner has to hit the obstacle");
            Assert.IsTrue(run.IsFinished);
            int depth = kind == HazardKind.Block
                ? CoinSprintRules.BlockHalfDepthMm
                : CoinSprintRules.GateHalfDepthMm;
            Assert.That(course.Rows[row].DistanceMm - depth - run.DistanceMm, Is.InRange(-speed, 0),
                "the run ends at the front of the obstacle");
        }

        /// <summary>Nothing may change after the hit: no coins, no metres, no time and no commands.</summary>
        [Test]
        public void AHitLocksTheResult()
        {
            CoinSprintRun run = RunInto(HazardKind.Block, 100, out _, out _);
            var before = (run.Tick, run.DistanceMm, run.Coins, run.Cleared, run.TargetLane, run.Lane);
            foreach (RunCommand command in System.Enum.GetValues(typeof(RunCommand)))
            {
                run.Apply(command);
            }

            for (int i = 0; i < 500; i++)
            {
                run.Step();
            }

            Assert.AreEqual(before, (run.Tick, run.DistanceMm, run.Coins, run.Cleared, run.TargetLane, run.Lane));
            Assert.IsFalse(run.IsAirborne || run.IsSliding);
        }

        /// <summary>The runner stays low for as long as the player does.</summary>
        [Test]
        public void DuckingLastsUntilThePlayerStands()
        {
            CoinSprintRun run = new CoinSprintRun(new CoinSprintCourse(1));
            run.Apply(RunCommand.Slide);
            Step(run, 1000);
            Assert.IsTrue(run.IsSliding);
            run.Apply(RunCommand.SlideEnd);
            Assert.IsFalse(run.IsSliding);
        }

        /// <summary>A jump out of a duck works at once, and the duck counts again from the landing.</summary>
        [Test]
        public void AJumpAndADuckNeverOverlap()
        {
            CoinSprintRun run = new CoinSprintRun(new CoinSprintCourse(1));
            run.Apply(RunCommand.Slide);
            run.Apply(RunCommand.Jump);
            Assert.IsTrue(run.IsAirborne);
            Assert.IsFalse(run.IsSliding);
            Step(run, CoinSprintRules.JumpTicks);
            Assert.IsFalse(run.IsAirborne);
            Assert.IsTrue(run.IsSliding);
        }

        /// <summary>A second jump in the air does not make the flight longer.</summary>
        [Test]
        public void AJumpInTheAirIsIgnored()
        {
            CoinSprintRun run = new CoinSprintRun(new CoinSprintCourse(1));
            run.Apply(RunCommand.Jump);
            Step(run, CoinSprintRules.JumpTicks - 1);
            run.Apply(RunCommand.Jump);
            Step(run, 1);
            Assert.IsFalse(run.IsAirborne);
        }

        /// <summary>Two quick lane changes both count, one after the other. The runner never skips a lane.</summary>
        [Test]
        public void ASecondLaneChangeWaitsForTheFirst()
        {
            CoinSprintRun run = new CoinSprintRun(new CoinSprintCourse(1));
            run.Apply(RunCommand.Left);
            Step(run, CoinSprintRules.LaneChangeTicks);
            Assert.AreEqual(0, run.Lane);

            run.Apply(RunCommand.Right);
            run.Apply(RunCommand.Right);
            Assert.AreEqual(1, run.TargetLane);
            int[] lanes = Enumerable.Range(0, 2 * CoinSprintRules.LaneChangeTicks).Select(_ =>
            {
                run.Step();
                return run.Lane;
            }).ToArray();
            Assert.AreEqual(2, run.Lane);
            CollectionAssert.IsOrdered(lanes);
            CollectionAssert.Contains(lanes, 1);
        }

        /// <summary>The latest wish replaces the one that waits, and the edge of the track stops it.</summary>
        [Test]
        public void OnlyTheLatestLaneChangeWaits()
        {
            CoinSprintRun run = new CoinSprintRun(new CoinSprintCourse(1));
            run.Apply(RunCommand.Left);
            run.Apply(RunCommand.Left);
            run.Apply(RunCommand.Right);
            Step(run, 50);
            Assert.AreEqual(1, run.TargetLane);

            run.Apply(RunCommand.Right);
            run.Apply(RunCommand.Right);
            Step(run, 50);
            Assert.AreEqual(2, run.TargetLane);
        }

        /// <summary>Someone who has stopped, or whom the camera has lost, is safe.</summary>
        [Test]
        public void AStandingRunnerHitsNothing()
        {
            CoinSprintRun run = new CoinSprintRun(new CoinSprintCourse(1));
            Step(run, 3000);
            Assert.IsFalse(run.IsCrashed);
            Assert.AreEqual(0, run.DistanceMm);
            Assert.AreEqual(3000, run.Tick);
        }

        // Follows the safe route up to the first obstacle of a kind that stands at this speed, and
        // steers into it.
        private static CoinSprintRun RunInto(HazardKind kind, int speed, out CoinSprintCourse course, out int row)
        {
            for (uint seed = 0; seed < 200; seed++)
            {
                course = new CoinSprintCourse(seed);
                CoinSprintCourse found = course;
                for (row = 1; row < course.Rows.Count; row++)
                {
                    CourseRow target = course.Rows[row];
                    int lane = Enumerable.Range(0, 3).FirstOrDefault(i =>
                        System.Math.Abs(i - target.GuideLane) <= 1 && target.Hazards[i] == kind);
                    bool fits = target.Hazards[lane] == kind && System.Math.Abs(lane - target.GuideLane) <= 1
                                && CoinSprintRules.SpeedAt(target.DistanceMm - 3000) == speed;
                    if (!fits)
                    {
                        continue;
                    }

                    CoursePilot.Guided(course, out RunTrace trace);
                    CoinSprintRun run = new CoinSprintRun(course);
                    int next = 0;
                    while (run.DistanceMm < found.Rows[row - 1].DistanceMm + 1600)
                    {
                        while (next < trace.Entries.Count && trace.Entries[next].Key == run.Tick)
                        {
                            run.Apply(trace.Entries[next++].Value);
                        }

                        run.Step();
                    }

                    run.Apply(RunCommand.SlideEnd);
                    while (!run.IsFinished && run.DistanceMm < target.DistanceMm + 2000)
                    {
                        if (run.TargetLane != lane)
                        {
                            run.Apply(run.TargetLane < lane ? RunCommand.Right : RunCommand.Left);
                        }

                        run.Step();
                    }

                    return run;
                }
            }

            throw new System.InvalidOperationException("No course has such an obstacle.");
        }

        private static void Step(CoinSprintRun run, int ticks)
        {
            for (int i = 0; i < ticks; i++)
            {
                run.Step();
            }
        }
    }
}
