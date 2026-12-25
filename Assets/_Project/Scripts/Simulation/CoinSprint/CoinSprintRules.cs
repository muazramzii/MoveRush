namespace MoveRush.Simulation.CoinSprint
{
    /// <summary>
    /// Ruleset version 1. Every number is an integer in ticks or millimetres so the client and the
    /// server agree bit for bit. Changing any value here requires a new <see cref="Version"/>.
    /// </summary>
    public static class CoinSprintRules
    {
        /// <summary>Identifies this exact set of numbers and generation steps.</summary>
        public const int Version = 1;

        /// <summary>Simulation steps per second.</summary>
        public const int TickRate = 50;

        /// <summary>Length of a run: 120 seconds. The clock never stops, not even when standing still.</summary>
        public const int DurationTicks = 120 * TickRate;

        /// <summary>Number of lanes.</summary>
        public const int LaneCount = 3;

        /// <summary>Lane every run starts in.</summary>
        public const int StartLane = 1;

        /// <summary>Ticks a lane change takes. The runner counts as being in the new lane halfway through.</summary>
        public const int LaneChangeTicks = 8;

        /// <summary>Ticks a jump keeps the runner off the ground.</summary>
        public const int JumpTicks = 36;

        /// <summary>Ticks a slide lasts.</summary>
        public const int SlideTicks = 40;

        /// <summary>Ticks after a jump or a slide before the next one is accepted.</summary>
        public const int RecoveryTicks = 5;

        /// <summary>Ticks without progress after a hit.</summary>
        public const int StumbleTicks = 40;

        /// <summary>Distance of the first obstacle row.</summary>
        public const int FirstRowMm = 20_000;

        /// <summary>Length of generated track. Longer than any run can cover.</summary>
        public const int CourseLengthMm = 720_000;

        /// <summary>Fewest ticks between two rows at the local speed: 1.5 seconds.</summary>
        public const int MinRowTicks = 75;

        /// <summary>Random ticks added to the row spacing.</summary>
        public const int RowTicksSpread = 26;

        /// <summary>Opening rows that never ask for a jump or a slide on the guided route.</summary>
        public const int IntroRows = 4;

        /// <summary>Most consecutive rows on the guided route that may ask for a jump or a slide.</summary>
        public const int MaxConsecutiveActions = 2;

        /// <summary>Ticks of track kept free of ground coins on both sides of a row.</summary>
        public const int CoinMarginTicks = 20;

        /// <summary>Half the depth of a gate that is jumped over or slid under.</summary>
        public const int GateHalfDepthMm = 300;

        /// <summary>Half the depth of a block that must be dodged.</summary>
        public const int BlockHalfDepthMm = 1_500;

        /// <summary>
        /// Forward speed. It depends on position and not on time, so the seconds between two rows
        /// are the same for everyone and pushing harder never buys a faster run.
        /// </summary>
        /// <param name="distanceMm">Position on the track.</param>
        /// <returns>Millimetres per tick.</returns>
        public static int SpeedAt(int distanceMm)
        {
            if (distanceMm < 150_000)
            {
                return 100;
            }

            if (distanceMm < 300_000)
            {
                return 110;
            }

            return distanceMm < 450_000 ? 120 : 130;
        }
    }
}
