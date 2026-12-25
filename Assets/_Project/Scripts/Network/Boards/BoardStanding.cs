using System.Collections.Generic;

namespace MoveRush.Network.Boards
{
    /// <summary>Own place on a board and the players around it.</summary>
    public sealed class BoardStanding
    {
        /// <summary>Creates the standing.</summary>
        /// <param name="me">Own line, or null without a ranked run.</param>
        /// <param name="nearby">Lines around it.</param>
        public BoardStanding(BoardEntry me, IReadOnlyList<BoardEntry> nearby)
        {
            Me = me;
            Nearby = nearby;
        }

        /// <summary>Own line, or null without a ranked run.</summary>
        public BoardEntry Me { get; }

        /// <summary>Lines around it.</summary>
        public IReadOnlyList<BoardEntry> Nearby { get; }
    }
}
