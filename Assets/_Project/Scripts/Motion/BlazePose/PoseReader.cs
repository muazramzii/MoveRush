using System;

namespace MoveRush.Motion.BlazePose
{
    /// <summary>Reads the second network, which finds the points of one body.</summary>
    public static class PoseReader
    {
        /// <summary>Width and height of the network's input. Its colours go from 0 to 1.</summary>
        public const int InputSize = 256;

        /// <summary>Number of points that the network reports.</summary>
        public const int PointCount = 39;

        /// <summary>Numbers for each point: X, Y, depth, visibility and presence.</summary>
        public const int PointValues = 5;

        // Two of the points are no body parts. They say where to look in the next picture.
        private const int HipPoint = 33;
        private const int TopPoint = 34;

        // Points of the network in the order of BodyPoint: left and right take turns.
        private static readonly int[] BodyPoints = { 11, 12, 23, 24, 25, 26, 27, 28, 15, 16 };

        /// <summary>Converts the points that the game needs.</summary>
        /// <param name="points">Output of the network.</param>
        /// <param name="area">Area that the network looked at.</param>
        /// <param name="view">How the camera delivers its picture.</param>
        /// <param name="frame">Receives the pose. Its time stays as it is.</param>
        public static void Read(
            float[] points, in PictureArea area, in CameraView view, PoseFrame frame)
        {
            frame.HalfWidth = view.HalfWidth;
            for (int i = 0; i < PoseFrame.PointCount; i++)
            {
                // The network tells left from right by the look of a person. In a mirrored picture
                // that is the wrong way round.
                var target = (BodyPoint)(view.Mirrored ? i ^ 1 : i);
                int start = BodyPoints[i] * PointValues;
                (float x, float y) = Point(points, BodyPoints[i], area);
                float confidence = Math.Min(ToShare(points[start + 3]), ToShare(points[start + 4]));
                frame[target] = view.ToPlayer(x / view.Width, y / view.Height, confidence);
            }
        }

        /// <summary>Where the body will be found in the next picture.</summary>
        /// <param name="points">Output of the network.</param>
        /// <param name="area">Area that the network looked at.</param>
        public static PictureArea Follow(float[] points, in PictureArea area) =>
            PictureArea.Around(Point(points, HipPoint, area), Point(points, TopPoint, area));

        /// <summary>Converts a raw number of a network into a share from 0 to 1.</summary>
        /// <param name="value">Raw number.</param>
        internal static float ToShare(float value) => (float)(1.0 / (1.0 + Math.Exp(-value)));

        private static (float X, float Y) Point(float[] points, int point, in PictureArea area) =>
            area.ToPicture(
                points[point * PointValues] / InputSize,
                points[(point * PointValues) + 1] / InputSize);
    }
}
