namespace MoveRush.Simulation.Arcade
{
    /// <summary>What the planner has to know about an obstacle.</summary>
    public readonly struct ObstacleKind
    {
        /// <summary>Describes an obstacle.</summary>
        /// <param name="length">Length along the track in metres.</param>
        /// <param name="weight">How often it comes, compared with the others.</param>
        /// <param name="minTier">Difficulty tier at which it starts to appear.</param>
        /// <param name="isPassable">True when a jump or a slide gets past it.</param>
        public ObstacleKind(float length, float weight, int minTier, bool isPassable)
        {
            Length = length;
            Weight = weight;
            MinTier = minTier;
            IsPassable = isPassable;
        }

        /// <summary>Length along the track in metres.</summary>
        public float Length { get; }

        /// <summary>How often it comes, compared with the others.</summary>
        public float Weight { get; }

        /// <summary>Difficulty tier at which it starts to appear.</summary>
        public int MinTier { get; }

        /// <summary>True when a jump or a slide gets past it.</summary>
        public bool IsPassable { get; }
    }
}
