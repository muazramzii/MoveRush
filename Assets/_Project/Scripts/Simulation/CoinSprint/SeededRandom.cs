namespace MoveRush.Simulation.CoinSprint
{
    /// <summary>
    /// SplitMix64. Chosen because it is a few lines of integer arithmetic that every language
    /// reproduces exactly, which the global engine generator can never promise.
    /// </summary>
    public struct SeededRandom
    {
        private const ulong Increment = 0x9E3779B97F4A7C15UL;
        private ulong state;

        /// <summary>Creates a stream that depends only on the course seed and the row index.</summary>
        /// <param name="seed">Course seed.</param>
        /// <param name="stream">Index of the independent stream.</param>
        public SeededRandom(uint seed, int stream)
        {
            unchecked
            {
                state = seed * 0xD1342543DE82EF95UL + (ulong)stream * 0xAF251AF3B0F025B5UL;
            }
        }

        /// <summary>Returns a value from zero up to, but not including, the bound.</summary>
        /// <param name="bound">Exclusive upper bound, at least one.</param>
        /// <returns>The next value of the stream.</returns>
        public int Next(int bound)
        {
            unchecked
            {
                state += Increment;
                ulong z = state;
                z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
                z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
                z ^= z >> 31;
                return (int)(((z >> 32) * (ulong)bound) >> 32);
            }
        }
    }
}
