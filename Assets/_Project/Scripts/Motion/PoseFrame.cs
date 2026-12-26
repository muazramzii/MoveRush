using System;

namespace MoveRush.Motion
{
    /// <summary>One estimated body pose. Instances are reused, so nothing may keep a reference.</summary>
    public sealed class PoseFrame
    {
        /// <summary>Number of tracked body points.</summary>
        public const int PointCount = 10;

        private readonly PosePoint[] points = new PosePoint[PointCount];

        /// <summary>
        /// When the camera picture became available, in seconds of a clock that never runs back.
        /// </summary>
        public double Time { get; set; }

        /// <summary>From the middle of the picture to its side, in picture heights.</summary>
        public float HalfWidth { get; set; } = float.PositiveInfinity;

        /// <summary>Gets or sets one body point.</summary>
        /// <param name="point">Point to access.</param>
        public PosePoint this[BodyPoint point]
        {
            get => points[(int)point];
            set => points[(int)point] = value;
        }

        /// <summary>Confidence of the less certain point of a pair.</summary>
        /// <param name="left">First point.</param>
        /// <param name="right">Second point.</param>
        public float Confidence(BodyPoint left, BodyPoint right) =>
            Math.Min(this[left].Confidence, this[right].Confidence);
    }
}
