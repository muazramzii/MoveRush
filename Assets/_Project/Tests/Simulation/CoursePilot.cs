using System;
using MoveRush.Simulation.CoinSprint;

namespace MoveRush.Tests.Simulation
{
    /// <summary>Plays courses for the tests, either along the guided route or at random.</summary>
    internal static class CoursePilot
    {
        /// <summary>Follows the coins and answers every hazard on the guided route.</summary>
        public static CoinSprintRun Guided(CoinSprintCourse course, out RunTrace trace)
        {
            trace = new RunTrace();
            CoinSprintRun run = new CoinSprintRun(course);
            Send(run, trace, RunCommand.PaceStart);
            int row = 0;
            int coin = 0;

            while (!run.IsFinished)
            {
                while (row < course.Rows.Count - 1 && course.Rows[row].DistanceMm + 300 < run.DistanceMm)
                {
                    row++;
                }

                while (coin < course.Coins.Count - 1 && course.Coins[coin].DistanceMm <= run.DistanceMm)
                {
                    coin++;
                }

                bool coinFirst = course.Coins[coin].DistanceMm <= course.Rows[row].DistanceMm;
                int wanted = coinFirst ? course.Coins[coin].Lane : course.Rows[row].GuideLane;
                if (wanted != run.TargetLane)
                {
                    Send(run, trace, wanted < run.TargetLane ? RunCommand.Left : RunCommand.Right);
                }

                CourseRow next = course.Rows[row];
                HazardKind hazard = next.Hazards[next.GuideLane];
                int ticksAway = (next.DistanceMm - run.DistanceMm) / CoinSprintRules.SpeedAt(run.DistanceMm);
                bool inReach = next.DistanceMm > run.DistanceMm && ticksAway <= CoinSprintRules.JumpTicks / 2
                               && !run.IsAirborne && !run.IsSliding;
                if (inReach && hazard == HazardKind.Low)
                {
                    Send(run, trace, RunCommand.Jump);
                }
                else if (inReach && hazard == HazardKind.High)
                {
                    Send(run, trace, RunCommand.Slide);
                }

                run.Step();
            }

            return run;
        }

        /// <summary>Presses buttons at random, including commands the rules must ignore.</summary>
        public static RunTrace Random(int seed)
        {
            Random random = new Random(seed);
            RunTrace trace = new RunTrace();
            trace.TryAdd(random.Next(20), RunCommand.PaceStart);

            for (int tick = 20; tick < CoinSprintRules.DurationTicks; tick += random.Next(1, 40))
            {
                int roll = random.Next(100);
                trace.TryAdd(tick, roll < 3 ? RunCommand.PaceStop
                    : roll < 12 ? RunCommand.PaceStart
                    : (RunCommand)random.Next(1, 5));
            }

            return trace;
        }

        private static void Send(CoinSprintRun run, RunTrace trace, RunCommand command)
        {
            if (trace.TryAdd(run.Tick, command))
            {
                run.Apply(command);
            }
        }
    }
}
