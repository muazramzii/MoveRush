using System;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network.Auth;
using MoveRush.Simulation.CoinSprint;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network.Runs
{
    /// <summary>Starts ranked attempts and hands finished ones to the outbox.</summary>
    public sealed class RankedRunService
    {
        private readonly ApiClient client;
        private readonly IAuthSession session;
        private readonly SubmissionOutbox outbox;
        private readonly NetworkSettings settings;
        private readonly INetworkTime time;

        /// <summary>Creates the service.</summary>
        /// <param name="client">Client to send with.</param>
        /// <param name="session">Sign-in.</param>
        /// <param name="outbox">Takes finished runs.</param>
        /// <param name="settings">Holds the build name.</param>
        /// <param name="time">Clock.</param>
        public RankedRunService(
            ApiClient client,
            IAuthSession session,
            SubmissionOutbox outbox,
            NetworkSettings settings,
            INetworkTime time)
        {
            this.client = client;
            this.session = session;
            this.outbox = outbox;
            this.settings = settings;
            this.time = time;
        }

        /// <summary>Asks for a ticket. Without one, only an unranked run is possible.</summary>
        /// <param name="division">How the game is controlled.</param>
        /// <param name="cancel">Gives up.</param>
        /// <returns>The ticket with the seed of the course.</returns>
        /// <exception cref="ApiException">No ticket was issued.</exception>
        public async Task<RankedTicket> StartAsync(Division division, CancellationToken cancel)
        {
            string player = session.PlayerId;
            var body = new JObject
            {
                ["division"] = division.ToName(),
                ["ruleset_version"] = CoinSprintRules.Version,
                ["client_build"] = settings.clientBuild
            };
            DateTimeOffset asked = time.Now;
            JObject answer = await client.SendAsync(ApiRequest.Post("/runs/start", body, true), cancel);
            JObject challenge = Json.Object(answer, "challenge");
            if (Json.Number(challenge, "ruleset_version") != CoinSprintRules.Version)
            {
                throw new ApiException(FailureKind.Refused, "update_required");
            }

            // The clock of this computer can be wrong, so only the length of the period is used.
            TimeSpan validFor = Json.Time(answer, "expires_at") - Json.Time(answer, "issued_at");
            return new RankedTicket(
                Json.Text(answer, "run_id"),
                Json.Text(answer, "ticket"),
                player,
                Json.Text(challenge, "id"),
                (uint)Json.Number(challenge, "seed", 0, uint.MaxValue),
                asked + validFor);
        }

        /// <summary>Puts a finished run into the outbox and tries to send it.</summary>
        /// <param name="ticket">Ticket of the attempt.</param>
        /// <param name="trace">Commands of the run.</param>
        /// <param name="coins">Coins that this game counted.</param>
        /// <param name="cancel">Stops sending. The run stays in the outbox.</param>
        /// <returns>Completes after the first attempt. The result arrives through the outbox.</returns>
        public Task FinishAsync(RankedTicket ticket, RunTrace trace, int coins, CancellationToken cancel)
        {
            outbox.Add(new WaitingRun(ticket, trace, coins, time.Now));
            return outbox.SendDueAsync(cancel);
        }
    }
}
