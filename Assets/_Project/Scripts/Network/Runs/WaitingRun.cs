using System;
using System.Globalization;
using MoveRush.Simulation.CoinSprint;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network.Runs
{
    /// <summary>A finished run that the server has not answered yet.</summary>
    public sealed class WaitingRun
    {
        /// <summary>Creates the entry.</summary>
        /// <param name="ticket">Ticket of the attempt.</param>
        /// <param name="trace">Commands of the run.</param>
        /// <param name="coins">Coins that this game counted.</param>
        /// <param name="finished">When the run ended.</param>
        public WaitingRun(RankedTicket ticket, RunTrace trace, int coins, DateTimeOffset finished)
            : this(ticket, trace, CoinSprintRules.Version, coins, finished)
        {
        }

        private WaitingRun(
            RankedTicket ticket, RunTrace trace, int ruleset, int coins, DateTimeOffset finished)
        {
            Ticket = ticket;
            Trace = trace;
            Ruleset = ruleset;
            Coins = coins;
            Finished = finished;
            NextAttempt = finished;
        }

        /// <summary>Ticket of the attempt.</summary>
        public RankedTicket Ticket { get; }

        /// <summary>Commands of the run.</summary>
        public RunTrace Trace { get; }

        /// <summary>Rules that the run was played with.</summary>
        public int Ruleset { get; }

        /// <summary>Coins that this game counted. Shown as provisional.</summary>
        public int Coins { get; }

        /// <summary>When the run ended.</summary>
        public DateTimeOffset Finished { get; }

        /// <summary>Failed attempts so far.</summary>
        public int Failures { get; private set; }

        /// <summary>Earliest time for the next attempt.</summary>
        public DateTimeOffset NextAttempt { get; private set; }

        /// <summary>Reason of the last failure, or null.</summary>
        public string LastCode { get; private set; }

        /// <summary>Reads an entry that was stored earlier.</summary>
        /// <param name="source">Stored form.</param>
        /// <returns>The entry, due at once.</returns>
        /// <exception cref="ApiException">The entry is damaged.</exception>
        public static WaitingRun Read(JObject source)
        {
            if (!RunTrace.TryDecode(Json.Text(source, "trace"), out RunTrace trace))
            {
                throw new ApiException(FailureKind.BadResponse, "unexpected_field_trace");
            }

            var ticket = new RankedTicket(
                Json.Text(source, "run_id"),
                Json.Text(source, "ticket"),
                Json.Text(source, "player_id"),
                Json.Text(source, "challenge_id"),
                (uint)Json.Number(source, "seed", 0, uint.MaxValue),
                Json.Time(source, "ends"));
            return new WaitingRun(
                ticket,
                trace,
                (int)Json.Number(source, "ruleset", 1),
                (int)Json.Number(source, "coins"),
                Json.Time(source, "finished"));
        }

        /// <summary>Form for storing.</summary>
        /// <returns>The entry as an object.</returns>
        public JObject Write()
        {
            return new JObject
            {
                ["run_id"] = Ticket.RunId,
                ["ticket"] = Ticket.Secret,
                ["player_id"] = Ticket.PlayerId,
                ["challenge_id"] = Ticket.ChallengeId,
                ["seed"] = Ticket.Seed,
                ["ends"] = Ticket.Ends.ToString("O", CultureInfo.InvariantCulture),
                ["trace"] = Trace.Encode(),
                ["ruleset"] = Ruleset,
                ["coins"] = Coins,
                ["finished"] = Finished.ToString("O", CultureInfo.InvariantCulture)
            };
        }

        /// <summary>Content of the submission.</summary>
        /// <returns>The body of the request.</returns>
        public JObject ToSubmission()
        {
            var events = new JArray();
            foreach (var entry in Trace.Entries)
            {
                events.Add(new JObject
                {
                    ["seq"] = events.Count + 1,
                    ["tick"] = entry.Key,
                    ["kind"] = NameOf(entry.Value)
                });
            }

            return new JObject
            {
                ["ticket"] = Ticket.Secret,
                ["ruleset_version"] = Ruleset,
                ["client_coins"] = Coins,
                ["events"] = events
            };
        }

        /// <summary>Notes a failed attempt.</summary>
        /// <param name="code">Reason.</param>
        /// <param name="next">Earliest time for the next attempt.</param>
        internal void Postpone(string code, DateTimeOffset next)
        {
            Failures++;
            LastCode = code;
            NextAttempt = next;
        }

        /// <summary>Changes the time of the next attempt without counting a failure.</summary>
        /// <param name="next">Earliest time for the next attempt.</param>
        internal void WaitUntil(DateTimeOffset next) => NextAttempt = next;

        private static string NameOf(RunCommand command)
        {
            return command switch
            {
                RunCommand.Left => "lane_left",
                RunCommand.Right => "lane_right",
                RunCommand.Jump => "jump",
                RunCommand.Slide => "slide",
                RunCommand.SlideEnd => "slide_end",
                RunCommand.PaceStart => "pace_start",
                RunCommand.PaceStop => "pace_stop",
                _ => throw new ArgumentOutOfRangeException(nameof(command))
            };
        }
    }
}
