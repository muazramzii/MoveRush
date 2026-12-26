using System;

namespace MoveRush.Motion.Flow
{
    /// <summary>Counts the seconds until a run starts or goes on.</summary>
    public sealed class StartTimer
    {
        private double end;

        /// <summary>Seconds left at the latest call.</summary>
        public float Left { get; private set; }

        /// <summary>Starts from the beginning.</summary>
        /// <param name="now">Current time.</param>
        /// <param name="seconds">Time to count.</param>
        public void Start(double now, float seconds)
        {
            end = now + seconds;
            Left = seconds;
        }

        /// <summary>Counts on.</summary>
        /// <param name="now">Current time.</param>
        /// <returns>True when the time is over.</returns>
        public bool IsOver(double now)
        {
            Left = (float)Math.Max(end - now, 0);
            return Left <= 0f;
        }
    }
}
