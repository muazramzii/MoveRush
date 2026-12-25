using System;

namespace MoveRush.Network
{
    /// <summary>
    /// Growing pauses between attempts. A random part keeps many games from coming back at the same
    /// moment after the server was away.
    /// </summary>
    public sealed class Backoff
    {
        private const double RandomPart = 0.25;
        private const int MostDoublings = 20;

        private readonly Random random;

        /// <summary>Creates the calculator.</summary>
        /// <param name="random">Source of the random part.</param>
        public Backoff(Random random = null)
        {
            this.random = random ?? new Random();
        }

        /// <summary>Pause after a failed attempt.</summary>
        /// <param name="failures">Failures so far, at least one.</param>
        /// <param name="first">Pause after the first failure in seconds.</param>
        /// <param name="longest">Upper bound in seconds.</param>
        /// <param name="wanted">Pause that the server asked for. It is never undercut.</param>
        /// <returns>How long to wait.</returns>
        public TimeSpan Next(int failures, double first, double longest, TimeSpan? wanted = null)
        {
            int doublings = Math.Min(Math.Max(failures - 1, 0), MostDoublings);
            double seconds = Math.Min(first * Math.Pow(2, doublings), longest);
            double part = RandomPart * random.NextDouble();
            return TimeSpan.FromSeconds(
                Math.Max(seconds * (1 - part), (wanted?.TotalSeconds ?? 0) * (1 + part)));
        }
    }
}
