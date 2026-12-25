using System;

namespace MoveRush.Network.Boards
{
    /// <summary>Which leaderboard to show.</summary>
    public sealed class BoardQuery
    {
        /// <summary>Creates the query.</summary>
        /// <param name="division">How the runs were controlled.</param>
        /// <param name="allTime">True for all weeks, false for the current one.</param>
        /// <param name="country">Two capital letters, or null for everyone.</param>
        /// <param name="cursor">Marker of the next page, or null for the first.</param>
        /// <param name="limit">Entries on a page.</param>
        public BoardQuery(
            Division division, bool allTime = false, string country = null, string cursor = null, int limit = 50)
        {
            string filter = $"?division={division.ToName()}&scope={(allTime ? "all_time" : "week")}";
            if (country != null)
            {
                filter += $"&country={Uri.EscapeDataString(country)}";
            }

            StandingPath = "/leaderboards/me" + filter;
            string page = cursor == null ? string.Empty : $"&cursor={Uri.EscapeDataString(cursor)}";
            PagePath = $"/leaderboards{filter}&limit={limit}{page}";
        }

        /// <summary>Path of the page.</summary>
        internal string PagePath { get; }

        /// <summary>Path of the own rank.</summary>
        internal string StandingPath { get; }
    }
}
