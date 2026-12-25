using System;

namespace MoveRush.Simulation
{
    /// <summary>
    /// The arcade score as plain arithmetic. It lives outside the engine so the client, the tests
    /// and the server can be held to one definition of rounding and overflow.
    /// </summary>
    public static class ScoreFormula
    {
        /// <summary>Points per collected coin in the shipped rules.</summary>
        public const int DefaultCoinWeight = 10;

        /// <summary>Points per whole metre in the shipped rules.</summary>
        public const int DefaultDistanceWeight = 2;

        /// <summary>Points per obstacle of the best streak in the shipped rules.</summary>
        public const int DefaultComboWeight = 50;

        /// <summary>
        /// Applies the formula. Distance is floored to whole metres before it is weighted, negative
        /// inputs count as zero, and a total beyond the integer range saturates instead of wrapping.
        /// </summary>
        /// <param name="coins">Coins collected.</param>
        /// <param name="distance">Distance travelled in metres.</param>
        /// <param name="bestCombo">Longest streak of cleared obstacles in the run.</param>
        /// <param name="coinWeight">Points per coin.</param>
        /// <param name="distanceWeight">Points per whole metre.</param>
        /// <param name="comboWeight">Points per obstacle of the best streak.</param>
        /// <returns>The total score.</returns>
        public static int Calculate(
            int coins,
            double distance,
            int bestCombo,
            int coinWeight = DefaultCoinWeight,
            int distanceWeight = DefaultDistanceWeight,
            int comboWeight = DefaultComboWeight)
        {
            long metres = double.IsNaN(distance) ? 0L : (long)Math.Floor(Math.Min(Math.Max(0d, distance), int.MaxValue));
            decimal total = (decimal)Math.Max(0, coins) * coinWeight
                            + (decimal)metres * distanceWeight
                            + (decimal)Math.Max(0, bestCombo) * comboWeight;

            return total >= int.MaxValue ? int.MaxValue : (int)Math.Max(0m, total);
        }
    }
}
