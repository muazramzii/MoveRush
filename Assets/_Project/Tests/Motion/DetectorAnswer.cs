using System;
using MoveRush.Motion.BlazePose;

namespace MoveRush.Tests.Motion
{
    /// <summary>Writes the answer that the detector would give for people at chosen places.</summary>
    internal static class DetectorAnswer
    {
        private const int Cells = 28;

        /// <summary>Creates the two outputs.</summary>
        /// <param name="searched">Area that the detector looked at.</param>
        /// <param name="people">Areas around the people in it.</param>
        public static (float[] Boxes, float[] Scores) With(
            in PictureArea searched, params PictureArea[] people)
        {
            (float[] boxes, float[] scores) = RecordedAnswer.Nobody;
            for (int i = 0; i < people.Length; i++)
            {
                // The first grid has two places in each cell.
                int start = i * 2 * PersonFinder.PlaceValues;
                scores[i * 2] = 3f;
                float distance = people[i].Size / 2.5f;
                (float X, float Y) hips = (people[i].CenterX, people[i].CenterY);
                (float X, float Y) top = (
                    hips.X + (distance * (float)Math.Sin(people[i].Angle)),
                    hips.Y - (distance * (float)Math.Cos(people[i].Angle)));
                Write(boxes, start + 4, i, searched, hips);
                Write(boxes, start + 6, i, searched, top);
            }

            return (boxes, scores);
        }

        private static void Write(
            float[] boxes, int column, int cell, in PictureArea searched, (float X, float Y) point)
        {
            double x = point.X - searched.CenterX;
            double y = point.Y - searched.CenterY;
            double cos = Math.Cos(searched.Angle);
            double sin = Math.Sin(searched.Angle);
            double u = (((x * cos) + (y * sin)) / searched.Size) + 0.5;
            double v = (((y * cos) - (x * sin)) / searched.Size) + 0.5;
            boxes[column] = (float)(u - ((cell + 0.5) / Cells)) * PersonFinder.InputSize;
            boxes[column + 1] = (float)(v - (0.5 / Cells)) * PersonFinder.InputSize;
        }
    }
}
