namespace MoveRush.Motion
{
    /// <summary>How one player stands when they do nothing. The result of a calibration.</summary>
    public readonly struct BodyBaseline
    {
        /// <summary>Creates a baseline.</summary>
        /// <param name="posture">Typical posture while standing.</param>
        /// <param name="sideSway">Natural sideways movement, in torso lengths.</param>
        /// <param name="heightSway">Natural up and down movement, in torso lengths.</param>
        public BodyBaseline(BodyPosture posture, float sideSway, float heightSway)
        {
            Posture = posture;
            SideSway = sideSway;
            HeightSway = heightSway;
        }

        /// <summary>Typical posture while standing.</summary>
        public BodyPosture Posture { get; }

        /// <summary>Natural sideways movement, in torso lengths.</summary>
        public float SideSway { get; }

        /// <summary>Natural up and down movement, in torso lengths.</summary>
        public float HeightSway { get; }
    }
}
