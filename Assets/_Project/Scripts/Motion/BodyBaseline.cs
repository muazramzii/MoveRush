namespace MoveRush.Motion
{
    /// <summary>How one player stands when they do nothing. The result of a calibration.</summary>
    public readonly struct BodyBaseline
    {
        /// <summary>Creates a baseline.</summary>
        /// <param name="posture">Typical posture while standing.</param>
        /// <param name="sideSway">Natural sideways movement, in torso lengths.</param>
        /// <param name="heightSway">Natural up and down movement, in torso lengths.</param>
        /// <param name="legSway">Natural difference between the legs, in torso lengths.</param>
        public BodyBaseline(BodyPosture posture, float sideSway, float heightSway, float legSway)
        {
            Posture = posture;
            SideSway = sideSway;
            HeightSway = heightSway;
            LegSway = legSway;
        }

        /// <summary>Typical posture while standing.</summary>
        public BodyPosture Posture { get; }

        /// <summary>Natural sideways movement, in torso lengths.</summary>
        public float SideSway { get; }

        /// <summary>Natural up and down movement, in torso lengths.</summary>
        public float HeightSway { get; }

        /// <summary>
        /// Natural difference between the legs, in torso lengths. Mostly errors of the pose model.
        /// </summary>
        public float LegSway { get; }
    }
}
