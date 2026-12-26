using System;

namespace MoveRush.Simulation.CoinSprint
{
    /// <summary>
    /// Plays a Coin Sprint in real time and writes down every command on the tick it took effect.
    /// The trace therefore always leads to the same coins as the run on the screen.
    /// </summary>
    public sealed class CoinSprintSession
    {
        /// <summary>Seconds that all pauses of a ranked run may take together.</summary>
        public const double LongestPause = 60;

        private const double TickLength = 1.0 / CoinSprintRules.TickRate;

        // A computer that hangs must not run on without the player. The rest counts as a pause.
        private const double LongestStep = 0.25;

        private double waiting;
        private double paused;
        private bool isDucking;

        /// <summary>Prepares a run. It stands still until the player starts marching.</summary>
        /// <param name="seed">Seed of the course.</param>
        public CoinSprintSession(uint seed)
        {
            Course = new CoinSprintCourse(seed);
            Run = new CoinSprintRun(Course);
        }

        /// <summary>Layout of the run.</summary>
        public CoinSprintCourse Course { get; }

        /// <summary>State of the run. Change it only through this class.</summary>
        public CoinSprintRun Run { get; }

        /// <summary>Commands so far.</summary>
        public RunTrace Trace { get; } = new RunTrace();

        /// <summary>True while the clock of the run stands still.</summary>
        public bool IsPaused { get; private set; }

        /// <summary>Seconds of pause left before the run stops counting. Show them during a pause.</summary>
        public double PauseLeft => Math.Max(LongestPause - paused, 0);

        /// <summary>Why the run no longer counts, or none.</summary>
        public RankingIssue Issue { get; private set; }

        /// <summary>Seconds left on the clock of the run. It stops at a hit.</summary>
        public double SecondsLeft => (CoinSprintRules.DurationTicks - Run.Tick) * TickLength;

        /// <summary>Share of the next tick that has passed, for smooth drawing between two ticks.</summary>
        public float TickProgress => (float)(waiting / TickLength);

        /// <summary>Gives a command to the run.</summary>
        /// <param name="command">Command of the player.</param>
        /// <returns>False when it came during a pause, after the end, or as the fifth on one tick.</returns>
        public bool Press(RunCommand command)
        {
            if (IsPaused || Run.IsFinished)
            {
                return false;
            }

            if (Trace.Entries.Count >= RunTrace.MaxEntries)
            {
                // Nobody can recount the run from here on, but the player keeps the control.
                Report(RankingIssue.TooManyCommands);
            }
            else if (!Trace.TryAdd(Run.Tick, command))
            {
                return false;
            }

            Run.Apply(command);
            return true;
        }

        /// <summary>Tells whether the player marches. Call it as often as you like.</summary>
        /// <param name="marching">True while the legs move.</param>
        public void SetMarching(bool marching)
        {
            if (marching != Run.IsPaceActive)
            {
                Press(marching ? RunCommand.PaceStart : RunCommand.PaceStop);
            }
        }

        /// <summary>Tells whether the player ducks. Call it as often as you like.</summary>
        /// <param name="ducking">True until the player stands again.</param>
        public void SetDucking(bool ducking)
        {
            if (ducking != isDucking && Press(ducking ? RunCommand.Slide : RunCommand.SlideEnd))
            {
                isDucking = ducking;
            }
        }

        /// <summary>Stops or continues the clock of the run.</summary>
        /// <param name="pause">True to stop it.</param>
        public void SetPaused(bool pause) => IsPaused = pause;

        /// <summary>Reports that the player changed the kind of control during the run.</summary>
        public void ReportInputChange()
        {
            if (Run.Tick > 0 && !Run.IsFinished)
            {
                Report(RankingIssue.InputChanged);
            }
        }

        /// <summary>Lets time pass.</summary>
        /// <param name="seconds">Real time since the last call.</param>
        public void Advance(double seconds)
        {
            if (Run.IsFinished || !(seconds > 0))
            {
                return;
            }

            double played = IsPaused ? 0 : Math.Min(seconds, LongestStep);
            paused += seconds - played;
            if (paused > LongestPause)
            {
                Report(RankingIssue.PausedTooLong);
            }

            waiting += played;
            while (waiting >= TickLength && !Run.IsFinished)
            {
                waiting -= TickLength;
                Run.Step();
            }
        }

        private void Report(RankingIssue issue)
        {
            if (Issue == RankingIssue.None)
            {
                Issue = issue;
            }
        }
    }
}
