using System;

namespace MoveRush.Motion
{
    /// <summary>
    /// Converts picture coordinates of a pose model into <see cref="PosePoint"/> values. This is
    /// the only place that knows about mirroring and rotation. A mirrored preview must not change
    /// anything here, because it only changes what is drawn.
    /// </summary>
    public readonly struct CameraView
    {
        private readonly int quarterTurns;
        private readonly float aspect;
        private readonly float side;

        /// <summary>Describes how the camera delivers its picture.</summary>
        /// <param name="width">Width of the delivered picture in pixels.</param>
        /// <param name="height">Height of the delivered picture in pixels.</param>
        /// <param name="clockwiseRotation">
        /// Clockwise turn that makes the picture upright: 0, 90, 180 or 270 degrees.
        /// </param>
        /// <param name="mirrored">True when the picture data itself is already mirrored.</param>
        public CameraView(int width, int height, int clockwiseRotation, bool mirrored)
        {
            if (width <= 0 || height <= 0)
            {
                throw new ArgumentOutOfRangeException(nameof(width), "The picture has no size.");
            }

            if (clockwiseRotation < 0 || clockwiseRotation > 270 || clockwiseRotation % 90 != 0)
            {
                throw new ArgumentOutOfRangeException(nameof(clockwiseRotation));
            }

            Width = width;
            Height = height;
            Mirrored = mirrored;
            quarterTurns = clockwiseRotation / 90;
            aspect = quarterTurns % 2 == 0 ? (float)width / height : (float)height / width;
            // Someone who faces a camera has their right hand on the left of a normal picture.
            side = mirrored ? 1f : -1f;
        }

        /// <summary>Width of the delivered picture in pixels.</summary>
        public int Width { get; }

        /// <summary>Height of the delivered picture in pixels.</summary>
        public int Height { get; }

        /// <summary>Clockwise turn that makes the picture upright, in degrees.</summary>
        public int ClockwiseRotation => quarterTurns * 90;

        /// <summary>True when the picture data itself is already mirrored.</summary>
        public bool Mirrored { get; }

        /// <summary>From the middle of the upright picture to its side, in picture heights.</summary>
        public float HalfWidth => aspect / 2f;

        /// <summary>Converts one point.</summary>
        /// <param name="u">Position from the left edge of the delivered picture, 0 to 1.</param>
        /// <param name="v">Position from its top edge, 0 to 1.</param>
        /// <param name="confidence">Confidence of the pose model, 0 to 1.</param>
        public PosePoint ToPlayer(float u, float v, float confidence)
        {
            float uprightU;
            float uprightV;
            switch (quarterTurns)
            {
                case 1:
                    uprightU = 1f - v;
                    uprightV = u;
                    break;
                case 2:
                    uprightU = 1f - u;
                    uprightV = 1f - v;
                    break;
                case 3:
                    uprightU = v;
                    uprightV = 1f - u;
                    break;
                default:
                    uprightU = u;
                    uprightV = v;
                    break;
            }

            return new PosePoint((uprightU - 0.5f) * aspect * side, 0.5f - uprightV, confidence);
        }
    }
}
