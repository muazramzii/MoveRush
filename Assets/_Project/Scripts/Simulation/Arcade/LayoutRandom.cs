using System.Collections.Generic;
using MoveRush.Simulation.CoinSprint;

namespace MoveRush.Simulation.Arcade
{
    /// <summary>
    /// Random numbers for one part of the track. Every part has its own stream, so that another coin
    /// pattern does not move the obstacles.
    /// </summary>
    public sealed class LayoutRandom
    {
        /// <summary>Stream for obstacles.</summary>
        public const int Obstacles = 1;

        /// <summary>Stream for coins.</summary>
        public const int Coins = 2;

        /// <summary>Stream for the looks of the road.</summary>
        public const int Tiles = 3;

        private const int Steps = 1 << 24;

        private SeededRandom random;

        /// <summary>Creates the numbers for one part of the track.</summary>
        /// <param name="seed">Seed of the run. The same one gives the same numbers.</param>
        /// <param name="stream">One of the streams of this class.</param>
        public LayoutRandom(uint seed, int stream)
        {
            random = new SeededRandom(seed, stream);
        }

        /// <summary>A whole number from zero to one less than the bound.</summary>
        /// <param name="bound">First number that is too large.</param>
        public int Below(int bound) => random.Next(bound);

        /// <summary>A number from zero up to, but never, one.</summary>
        public float Share() => (float)random.Next(Steps) / Steps;

        /// <summary>A number between two others.</summary>
        /// <param name="least">Smallest result.</param>
        /// <param name="most">Largest result.</param>
        public float Between(float least, float most) => least + ((most - least) * Share());

        /// <summary>Picks an entry. One with twice the weight comes twice as often.</summary>
        /// <param name="weights">Weights. Negative ones count as zero.</param>
        /// <returns>Position in the list, the first when no entry has a weight, or -1 for an empty list.</returns>
        public int Pick(IReadOnlyList<float> weights)
        {
            float total = 0f;
            for (int i = 0; i < weights.Count; i++)
            {
                total += weights[i] > 0f ? weights[i] : 0f;
            }

            float roll = Share() * total;
            int last = weights.Count > 0 ? 0 : -1;
            for (int i = 0; i < weights.Count; i++)
            {
                if (weights[i] <= 0f)
                {
                    continue;
                }

                last = i;
                roll -= weights[i];
                if (roll < 0f)
                {
                    break;
                }
            }

            return last;
        }
    }
}
