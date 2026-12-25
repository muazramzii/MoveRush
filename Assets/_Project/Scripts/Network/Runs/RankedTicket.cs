using System;

namespace MoveRush.Network.Runs
{
    /// <summary>Permission for one ranked attempt.</summary>
    public sealed class RankedTicket
    {
        /// <summary>Creates the ticket.</summary>
        /// <param name="runId">Identifier of the attempt.</param>
        /// <param name="secret">Proof that the attempt belongs to this game.</param>
        /// <param name="playerId">Player who started it.</param>
        /// <param name="challengeId">Challenge of the week.</param>
        /// <param name="seed">Seed of the course.</param>
        /// <param name="ends">Last moment to submit, by the clock of this computer.</param>
        public RankedTicket(
            string runId, string secret, string playerId, string challengeId, uint seed, DateTimeOffset ends)
        {
            RunId = runId;
            Secret = secret;
            PlayerId = playerId;
            ChallengeId = challengeId;
            Seed = seed;
            Ends = ends;
        }

        /// <summary>Identifier of the attempt.</summary>
        public string RunId { get; }

        /// <summary>Proof that the attempt belongs to this game. Must not be logged.</summary>
        public string Secret { get; }

        /// <summary>Player who started it.</summary>
        public string PlayerId { get; }

        /// <summary>Challenge of the week.</summary>
        public string ChallengeId { get; }

        /// <summary>Seed of the course.</summary>
        public uint Seed { get; }

        /// <summary>Last moment to submit, by the clock of this computer.</summary>
        public DateTimeOffset Ends { get; }
    }
}
