using System;

namespace MoveRush.Motion.BlazePose
{
    /// <summary>
    /// A square part of the camera picture that a network looks at. It may be turned and may reach
    /// beyond the picture, where everything is black. Positions are pixels from the top left corner.
    /// </summary>
    public readonly struct PictureArea
    {
        // Room around the body, as in the pipeline that the networks were trained for.
        private const float Margin = 1.25f;

        /// <summary>Creates an area.</summary>
        /// <param name="centerX">Middle, from the left edge.</param>
        /// <param name="centerY">Middle, from the top edge.</param>
        /// <param name="size">Length of a side.</param>
        /// <param name="angle">Clockwise turn of the area in radians.</param>
        public PictureArea(float centerX, float centerY, float size, float angle)
        {
            CenterX = centerX;
            CenterY = centerY;
            Size = size;
            Angle = angle;
        }

        /// <summary>Middle, from the left edge.</summary>
        public float CenterX { get; }

        /// <summary>Middle, from the top edge.</summary>
        public float CenterY { get; }

        /// <summary>Length of a side.</summary>
        public float Size { get; }

        /// <summary>Clockwise turn of the area in radians.</summary>
        public float Angle { get; }

        /// <summary>True when a network can look at the area.</summary>
        public bool IsUsable =>
            Size >= 1f && IsNumber(Size) && IsNumber(CenterX) && IsNumber(CenterY) && IsNumber(Angle);

        /// <summary>The smallest area with the whole picture, turned so that people stand upright.</summary>
        /// <param name="view">How the camera delivers its picture.</param>
        public static PictureArea Whole(in CameraView view) => new PictureArea(
            view.Width / 2f,
            view.Height / 2f,
            Math.Max(view.Width, view.Height),
            -view.ClockwiseRotation * (float)Math.PI / 180f);

        /// <summary>The area around a body, turned so that the body stands upright in it.</summary>
        /// <param name="hips">Middle of the hips.</param>
        /// <param name="top">Point above the head, as far from the hips as the body reaches.</param>
        public static PictureArea Around((float X, float Y) hips, (float X, float Y) top)
        {
            double x = top.X - hips.X;
            double y = top.Y - hips.Y;
            return new PictureArea(
                hips.X,
                hips.Y,
                (float)Math.Sqrt((x * x) + (y * y)) * 2f * Margin,
                (float)(Math.Atan2(y, x) + (Math.PI / 2.0)));
        }

        /// <summary>Finds a point of the area in the picture.</summary>
        /// <param name="u">Position from the left edge of the area, 0 to 1.</param>
        /// <param name="v">Position from its top edge, 0 to 1.</param>
        public (float X, float Y) ToPicture(float u, float v)
        {
            float x = (u - 0.5f) * Size;
            float y = (v - 0.5f) * Size;
            float cos = (float)Math.Cos(Angle);
            float sin = (float)Math.Sin(Angle);
            return (CenterX + (x * cos) - (y * sin), CenterY + (x * sin) + (y * cos));
        }

        private static bool IsNumber(float value) => !float.IsNaN(value) && !float.IsInfinity(value);
    }
}
