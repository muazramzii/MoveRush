using System;

namespace MoveRush.Motion.BlazePose
{
    /// <summary>Reads the first network, which looks for people in the whole picture.</summary>
    public static class PersonFinder
    {
        /// <summary>
        /// Width and height of the network's input. Its colours go from -1 to 1. Average the pixels
        /// when the picture is made smaller. Skipping them hides players who stand far away.
        /// </summary>
        public const int InputSize = 224;

        /// <summary>Number of places at which the network can report a person.</summary>
        public const int PlaceCount = 2254;

        /// <summary>Number of values for each place.</summary>
        public const int PlaceValues = 12;

        private const float LeastScore = 0.5f;

        // Each place reports a face box and then four points. The first two describe the body.
        private const int HipColumn = 4;
        private const int TopColumn = 6;

        private static readonly (float X, float Y)[] Places = CreatePlaces();

        /// <summary>Finds the player.</summary>
        /// <param name="boxes">First output, <see cref="PlaceValues"/> numbers for each place.</param>
        /// <param name="scores">Second output, one number for each place.</param>
        /// <param name="searched">Area that the network looked at.</param>
        /// <param name="body">Area around the player.</param>
        /// <returns>False when nobody is there.</returns>
        public static bool TryFind(
            float[] boxes, float[] scores, in PictureArea searched, out PictureArea body)
        {
            if (boxes.Length != PlaceCount * PlaceValues || scores.Length != PlaceCount)
            {
                throw new ArgumentException("This is not the output of the detector.");
            }

            body = default;
            float best = 0f;
            for (int place = 0; place < PlaceCount; place++)
            {
                float score = PoseReader.ToShare(scores[place]);
                if (score < LeastScore)
                {
                    continue;
                }

                PictureArea area = PictureArea.Around(
                    Point(boxes, place, HipColumn, searched), Point(boxes, place, TopColumn, searched));

                // The player stands closest to the camera. Somebody behind them looks smaller.
                if (area.IsUsable && score * area.Size > best)
                {
                    best = score * area.Size;
                    body = area;
                }
            }

            return best > 0f;
        }

        private static (float X, float Y) Point(
            float[] boxes, int place, int column, in PictureArea searched)
        {
            int start = (place * PlaceValues) + column;
            return searched.ToPicture(
                Places[place].X + (boxes[start] / InputSize),
                Places[place].Y + (boxes[start + 1] / InputSize));
        }

        // Three grids over the picture, with two places in each cell of the fine ones and six in the
        // coarse one. The order has to be the one of the network.
        private static (float X, float Y)[] CreatePlaces()
        {
            var places = new (float X, float Y)[PlaceCount];
            int next = 0;
            foreach ((int cells, int repeat) in new[] { (28, 2), (14, 2), (7, 6) })
            {
                for (int cell = 0; cell < cells * cells; cell++)
                {
                    for (int i = 0; i < repeat; i++)
                    {
                        places[next++] = (((cell % cells) + 0.5f) / cells, ((cell / cells) + 0.5f) / cells);
                    }
                }
            }

            return places;
        }
    }
}
