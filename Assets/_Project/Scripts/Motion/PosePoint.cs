namespace MoveRush.Motion
{
    /// <summary>
    /// One body point as the player would describe it: X grows towards the player's right, Y grows
    /// upwards, both measured in picture heights from the centre of the picture.
    /// </summary>
    public readonly struct PosePoint
    {
        /// <summary>Creates a point.</summary>
        /// <param name="x">Distance to the player's right.</param>
        /// <param name="y">Distance upwards.</param>
        /// <param name="confidence">How sure the pose model is, from 0 to 1.</param>
        public PosePoint(float x, float y, float confidence)
        {
            X = x;
            Y = y;
            Confidence = confidence;
        }

        /// <summary>Distance from the picture centre towards the player's right.</summary>
        public float X { get; }

        /// <summary>Distance from the picture centre upwards.</summary>
        public float Y { get; }

        /// <summary>How sure the pose model is that the point is there, from 0 to 1.</summary>
        public float Confidence { get; }
    }
}
