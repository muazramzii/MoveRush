using System;
using System.Collections.Generic;
using MoveRush.Simulation.CoinSprint;

namespace MoveRush.Tests.Simulation
{
    /// <summary>Plays courses for the tests, either along the guided route or at random.</summary>
    internal static class CoursePilot
    {
        /// <summary>Follows the coins and answers every hazard on the guided route.</summary>
        /// <param name="course">Course to play.</param>
        /// <param name="trace">Commands that were sent.</param>
        /// <param name="delayTicks">Ticks between deciding and the command arriving, as with a camera.</param>
        public static CoinSprintRun Guided(CoinSprintCourse course, out RunTrace trace, int delayTicks = 0) =>
            Play(course, out trace, delayTicks, null);

        /// <summary>Follows the route, but sends a wrong command now and then until one of them is fatal.</summary>
        public static CoinSprintRun Careless(CoinSprintCourse course, int seed, out RunTrace trace) =>
            Play(course, out trace, 0, new Random(seed));

        /// <summary>Presses buttons at random, including commands the rules must ignore.</summary>
        public static RunTrace Random(CoinSprintCourse course, int seed)
        {
            Random random = new Random(seed);
            RunTrace trace = new RunTrace();
            CoinSprintRun run = new CoinSprintRun(course);
            Send(run, trace, RunCommand.PaceStart);
            int next = 20;
            while (!run.IsFinished)
            {
                if (run.Tick == next)
                {
                    next += random.Next(1, 40);
                    Send(run, trace, (RunCommand)random.Next(1, 8));
                }

                run.Step();
            }

            return trace;
        }

        private static CoinSprintRun Play(
            CoinSprintCourse course, out RunTrace trace, int delayTicks, Random careless)
        {
            Queue<KeyValuePair<int, RunCommand>> pending = new Queue<KeyValuePair<int, RunCommand>>();
            trace = new RunTrace();
            CoinSprintRun run = new CoinSprintRun(course);
            Send(run, trace, RunCommand.PaceStart);
            int row = 0;
            int coin = 0;
            bool isDucking = false;

            while (!run.IsFinished)
            {
                while (row < course.Rows.Count - 1 && course.Rows[row].DistanceMm + 300 < run.DistanceMm)
                {
                    row++;
                    if (isDucking)
                    {
                        isDucking = false;
                        Decide(RunCommand.SlideEnd);
                    }
                }

                while (coin < course.Coins.Count - 1 && course.Coins[coin].DistanceMm <= run.DistanceMm)
                {
                    coin++;
                }

                bool coinFirst = course.Coins[coin].DistanceMm <= course.Rows[row].DistanceMm;
                int wanted = coinFirst ? course.Coins[coin].Lane : course.Rows[row].GuideLane;
                if (pending.Count == 0 && wanted != run.TargetLane)
                {
                    Decide(wanted < run.TargetLane ? RunCommand.Left : RunCommand.Right);
                }

                CourseRow next = course.Rows[row];
                HazardKind hazard = next.Hazards[next.GuideLane];
                int ticksAway = (next.DistanceMm - run.DistanceMm) / CoinSprintRules.SpeedAt(run.DistanceMm);
                bool inReach = next.DistanceMm > run.DistanceMm && ticksAway <= CoinSprintRules.JumpTicks / 2
                               && pending.Count == 0 && !run.IsAirborne && !isDucking;
                if (inReach && hazard == HazardKind.Low)
                {
                    Decide(RunCommand.Jump);
                }
                else if (inReach && hazard == HazardKind.High)
                {
                    isDucking = true;
                    Decide(RunCommand.Slide);
                }

                if (careless != null && careless.Next(80) == 0)
                {
                    Decide((RunCommand)careless.Next(1, 8));
                }
                else if (careless != null && !run.IsPaceActive && careless.Next(10) == 0)
                {
                    Decide(RunCommand.PaceStart);
                }

                while (pending.Count > 0 && pending.Peek().Key <= run.Tick)
                {
                    Send(run, trace, pending.Dequeue().Value);
                }

                run.Step();
            }

            return run;

            void Decide(RunCommand command) =>
                pending.Enqueue(new KeyValuePair<int, RunCommand>(run.Tick + delayTicks, command));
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
