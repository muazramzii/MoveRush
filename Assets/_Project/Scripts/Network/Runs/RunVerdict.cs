using Newtonsoft.Json.Linq;

namespace MoveRush.Network.Runs
{
    /// <summary>How a submission ended.</summary>
    public enum VerdictKind
    {
        /// <summary>Counted and ranked.</summary>
        Accepted,

        /// <summary>Counted but not ranked.</summary>
        Unranked,

        /// <summary>The commands contradict each other.</summary>
        Rejected,

        /// <summary>It reached the server too late, or never.</summary>
        Expired,

        /// <summary>The server refused it for another reason, given in <see cref="RunVerdict.Code"/>.</summary>
        Refused
    }

    /// <summary>
    /// What the server decided about a run. Its numbers replace those that the game showed.
    /// </summary>
    public sealed class RunVerdict
    {
        private RunVerdict(string runId, VerdictKind kind, string code)
        {
            RunId = runId;
            Kind = kind;
            Code = code;
        }

        /// <summary>Identifier of the attempt.</summary>
        public string RunId { get; }

        /// <summary>How it ended.</summary>
        public VerdictKind Kind { get; }

        /// <summary>Reason as a key for translated messages, or null.</summary>
        public string Code { get; }

        /// <summary>Coins that the server counted.</summary>
        public int Coins { get; private set; }

        /// <summary>Score that the server counted.</summary>
        public long Score { get; private set; }

        /// <summary>Longest combo that the server counted.</summary>
        public int BestCombo { get; private set; }

        /// <summary>Rank on the board of the week, or null.</summary>
        public int? Rank { get; private set; }

        /// <summary>True when this is the best run of the player on that board.</summary>
        public bool IsPersonalBest { get; private set; }

        /// <summary>A run that got no result.</summary>
        /// <param name="runId">Identifier of the attempt.</param>
        /// <param name="kind">How it ended.</param>
        /// <param name="code">Reason.</param>
        /// <returns>The verdict.</returns>
        public static RunVerdict Without(string runId, VerdictKind kind, string code)
        {
            return new RunVerdict(runId, kind, code);
        }

        /// <summary>Reads the answer to a submission.</summary>
        /// <param name="answer">Answer of the server.</param>
        /// <returns>The verdict.</returns>
        public static RunVerdict Read(JObject answer)
        {
            string status = Json.Text(answer, "status");
            VerdictKind kind = status switch
            {
                "accepted" => VerdictKind.Accepted,
                "unranked" => VerdictKind.Unranked,
                "rejected" => VerdictKind.Rejected,
                _ => throw new ApiException(FailureKind.BadResponse, "unexpected_field_status")
            };
            bool ranked = answer["rank"] != null && answer["rank"].Type != JTokenType.Null;
            return new RunVerdict(Json.Text(answer, "run_id"), kind, Json.OptionalText(answer, "reason"))
            {
                Coins = (int)Json.Number(answer, "coins"),
                Score = Json.Number(answer, "score", 0, long.MaxValue),
                BestCombo = (int)Json.Number(answer, "best_combo"),
                Rank = ranked ? (int)Json.Number(answer, "rank", 1) : (int?)null,
                IsPersonalBest = Json.Flag(answer, "personal_best")
            };
        }
    }
}
