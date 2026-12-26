namespace MoveRush.Simulation.Arcade
{
    /// <summary>How dense a track may become.</summary>
    public sealed class TrackRules
    {
        /// <summary>Number of lanes.</summary>
        public int LaneCount { get; set; } = 3;

        /// <summary>Lanes that stay empty in every row.</summary>
        public int MinFreeLanes { get; set; } = 1;

        /// <summary>Metres at the start of a run without obstacles.</summary>
        public float SafeStart { get; set; }

        /// <summary>Clear road before every row in metres.</summary>
        public float MinGap { get; set; }

        /// <summary>Clear road before every row in seconds.</summary>
        public float ReactionSeconds { get; set; }

        /// <summary>Largest random extra gap, as a share of the planned one.</summary>
        public float Jitter { get; set; }

        /// <summary>Rows on a tile at the slowest speed.</summary>
        public float MinRowsPerTile { get; set; }

        /// <summary>Rows on a tile at the highest speed.</summary>
        public float MaxRowsPerTile { get; set; }
    }
}
