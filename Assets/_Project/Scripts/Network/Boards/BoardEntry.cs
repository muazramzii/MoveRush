using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network.Boards
{
    /// <summary>One line of a leaderboard.</summary>
    public sealed class BoardEntry
    {
        private const int LongestName = 20;

        /// <summary>Rank, starting at one.</summary>
        public int Rank { get; private set; }

        /// <summary>Public name, safe to put into a text field that understands tags.</summary>
        public string DisplayName { get; private set; }

        /// <summary>Two capital letters, or null.</summary>
        public string Country { get; private set; }

        /// <summary>Collected coins.</summary>
        public int Coins { get; private set; }

        /// <summary>Score.</summary>
        public long Score { get; private set; }

        /// <summary>Longest combo.</summary>
        public int BestCombo { get; private set; }

        /// <summary>Reads one line.</summary>
        /// <param name="source">Answer of the server.</param>
        /// <returns>The line.</returns>
        internal static BoardEntry Read(JObject source)
        {
            return new BoardEntry
            {
                Rank = (int)Json.Number(source, "rank", 1),
                DisplayName = Plain(Json.Text(source, "display_name")),
                Country = Json.OptionalText(source, "country"),
                Coins = (int)Json.Number(source, "coins"),
                Score = Json.Number(source, "score", 0, long.MaxValue),
                BestCombo = (int)Json.Number(source, "best_combo")
            };
        }

        /// <summary>Reads a list of lines.</summary>
        /// <param name="source">Answer of the server.</param>
        /// <param name="name">Name of the list.</param>
        /// <returns>The lines.</returns>
        internal static IReadOnlyList<BoardEntry> ReadList(JObject source, string name)
        {
            return Json.List(source, name).Select(item => Read(item as JObject ?? new JObject())).ToList();
        }

        // The server checks names, but other people chose them. TextMesh Pro would obey tags such as
        // <size=900>, and control characters can turn a line around.
        private static string Plain(string name)
        {
            var text = new StringBuilder();
            foreach (char letter in name)
            {
                UnicodeCategory category = char.GetUnicodeCategory(letter);
                bool hidden = category == UnicodeCategory.Control || category == UnicodeCategory.Format;
                if (!hidden && letter != '<' && letter != '>' && text.Length < LongestName)
                {
                    text.Append(letter);
                }
            }

            return text.ToString();
        }
    }
}
