using System.Collections.Generic;
using MoveRush.Motion.BlazePose;

namespace MoveRush.Tests.Motion
{
    /// <summary>
    /// What the real networks answered for one picture of a drawn person in a drawn room, 1280 by
    /// 720 pixels. Hips at (560, 360), upper body 180 pixels long. Numbers that the game does not
    /// read are left out. tools/PoseCheck shows how such pictures are made.
    /// </summary>
    internal static class RecordedAnswer
    {
        /// <summary>Area of the picture that the second network was shown.</summary>
        public static readonly PictureArea Area = new PictureArea(600f, 340f, 1000f, 0.1f);

        // Score and twelve values for each place that saw somebody. The other places were below zero.
        private static readonly Dictionary<int, float[]> Places = new Dictionary<int, float[]>
        {
            { 471, new[] { 0.57f, 5.63f, 6.46f, 44.87f, 44.87f, 6.4f, 42.81f, 5.02f, -13.02f, 5.48f, 11.98f, 4.73f, -27.36f } },
            { 473, new[] { 1.36f, -2.52f, 6.66f, 44.78f, 44.78f, -0.69f, 41.92f, -3.06f, -11.88f, -2.02f, 12.23f, -3.64f, -25.53f } },
            { 527, new[] { 2.14f, 6.46f, -0.86f, 44.77f, 44.77f, 5.49f, 37.21f, 6.17f, -20.21f, 5.96f, 5.78f, 6.24f, -34.8f } },
            { 529, new[] { 3.18f, -2.38f, -1.16f, 44.84f, 44.84f, -1.78f, 36.68f, -2.6f, -20.82f, -2.19f, 5.26f, -2.68f, -35.47f } },
            { 583, new[] { 0.15f, 4.92f, -7.43f, 44.84f, 44.83f, 5.99f, 31f, 5.68f, -29.27f, 5.63f, -1.47f, 5.35f, -43.99f } },
            { 585, new[] { 0.59f, -2.34f, -8.07f, 44.79f, 44.78f, -2.33f, 30.22f, -2.68f, -29.49f, -2.47f, -2.27f, -2.32f, -43.89f } },
            { 1690, new[] { 1.37f, 9.95f, 3.31f, 44.71f, 44.7f, 7.58f, 38.69f, 10.43f, -16.29f, 8.97f, 8.31f, 10.74f, -30.45f } },
            { 1692, new[] { 2.74f, -6.61f, 2.3f, 44.73f, 44.71f, -6.49f, 38.19f, -6.2f, -16.1f, -6.48f, 8.16f, -6.19f, -30.26f } }
        };

        private static readonly Dictionary<int, float[]> BodyPoints = new Dictionary<int, float[]>
        {
            { 11, new[] { 128.91f, 87.26f, -64.32f, 8.14f, 7.53f } },
            { 12, new[] { 98.05f, 92.12f, -60.65f, 6.81f, 6.52f } },
            { 15, new[] { 140.58f, 131.94f, -46.58f, 2.5f, 5.34f } },
            { 16, new[] { 94.04f, 136.29f, -17.14f, 1.82f, 4.52f } },
            { 23, new[] { 126.95f, 134.12f, -4.19f, 5.17f, 4.87f } },
            { 24, new[] { 109.02f, 136.52f, 4.21f, 5.3f, 4.65f } },
            { 25, new[] { 130.63f, 168.17f, -1.86f, 2.67f, 4.91f } },
            { 26, new[] { 112.99f, 171.68f, 7.36f, 2.47f, 4.36f } },
            { 27, new[] { 134.95f, 203.09f, 48.48f, 2.33f, 3.58f } },
            { 28, new[] { 118.78f, 205.17f, 54.34f, 2.02f, 3.66f } },
            { 33, new[] { 117.99f, 135.66f, 0.05f, -19.33f, 18.59f } },
            { 34, new[] { 109.43f, 45f, 0.22f, -19.26f, 18.6f } }
        };

        public static float[] Points
        {
            get
            {
                var points = new float[PoseReader.PointCount * PoseReader.PointValues];
                foreach (KeyValuePair<int, float[]> point in BodyPoints)
                {
                    point.Value.CopyTo(points, point.Key * PoseReader.PointValues);
                }

                return points;
            }
        }

        public static (float[] Boxes, float[] Scores) Detection
        {
            get
            {
                (float[] boxes, float[] scores) = Nobody;
                foreach (KeyValuePair<int, float[]> place in Places)
                {
                    scores[place.Key] = place.Value[0];
                    for (int i = 0; i < PersonFinder.PlaceValues; i++)
                    {
                        boxes[(place.Key * PersonFinder.PlaceValues) + i] = place.Value[i + 1];
                    }
                }

                return (boxes, scores);
            }
        }

        public static (float[] Boxes, float[] Scores) Nobody
        {
            get
            {
                var scores = new float[PersonFinder.PlaceCount];
                for (int i = 0; i < scores.Length; i++)
                {
                    scores[i] = -147f;
                }

                return (new float[PersonFinder.PlaceCount * PersonFinder.PlaceValues], scores);
            }
        }
    }
}
