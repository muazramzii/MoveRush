using System;
using System.Collections.Generic;

namespace MoveRush.Network.Boards
{
    /// <summary>A page of a leaderboard and how old it is.</summary>
    public sealed class BoardPage
    {
        /// <summary>Creates the page.</summary>
        /// <param name="challengeId">Challenge of the week, or null for all weeks.</param>
        /// <param name="entries">Lines of the page.</param>
        /// <param name="nextCursor">Marker of the next page, or null.</param>
        /// <param name="fetched">When the server sent it.</param>
        /// <param name="isStale">True when it could not be refreshed.</param>
        public BoardPage(
            string challengeId,
            IReadOnlyList<BoardEntry> entries,
            string nextCursor,
            DateTimeOffset fetched,
            bool isStale)
        {
            ChallengeId = challengeId;
            Entries = entries;
            NextCursor = nextCursor;
            Fetched = fetched;
            IsStale = isStale;
        }

        /// <summary>
        /// Challenge of the week, or null for all weeks. An old page can belong to an earlier week, and
        /// the screen has to name that week.
        /// </summary>
        public string ChallengeId { get; }

        /// <summary>Lines of the page.</summary>
        public IReadOnlyList<BoardEntry> Entries { get; }

        /// <summary>Marker of the next page, or null.</summary>
        public string NextCursor { get; }

        /// <summary>When the server sent it.</summary>
        public DateTimeOffset Fetched { get; }

        /// <summary>True when it could not be refreshed. Must be visible to the player.</summary>
        public bool IsStale { get; }
    }
}
