namespace MoveRush.Simulation.Arcade
{
    /// <summary>One obstacle on the track.</summary>
    public readonly struct PlannedObstacle
    {
        /// <summary>Creates an obstacle.</summary>
        /// <param name="kind">Position in the list of kinds.</param>
        /// <param name="lane">Lane that it blocks.</param>
        /// <param name="start">Distance into the run at which it begins, in metres.</param>
        /// <param name="length">Length in metres.</param>
        public PlannedObstacle(int kind, int lane, float start, float length)
        {
            Kind = kind;
            Lane = lane;
            Start = start;
            Length = length;
        }

        /// <summary>Position in the list of kinds.</summary>
        public int Kind { get; }

        /// <summary>Lane that it blocks.</summary>
        public int Lane { get; }

        /// <summary>Distance into the run at which it begins, in metres.</summary>
        public float Start { get; }

        /// <summary>Length in metres.</summary>
        public float Length { get; }

        /// <summary>Distance into the run of its middle, in metres.</summary>
        public float Middle => Start + (Length / 2f);

        /// <summary>Distance into the run at which it ends, in metres.</summary>
        public float End => Start + Length;
    }
}
