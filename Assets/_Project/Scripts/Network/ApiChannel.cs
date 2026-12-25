using System;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network.Http;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network
{
    /// <summary>
    /// Sends requests, repeats harmless ones, and turns every answer into an object or an
    /// <see cref="ApiException"/>. It knows nothing about sign-in.
    /// </summary>
    public sealed class ApiChannel
    {
        private readonly IHttpTransport transport;
        private readonly NetworkSettings settings;
        private readonly INetworkTime time;
        private readonly Backoff backoff;

        /// <summary>Creates the channel.</summary>
        /// <param name="transport">Connection to use.</param>
        /// <param name="settings">Limits.</param>
        /// <param name="time">Clock.</param>
        /// <param name="backoff">Pauses between attempts.</param>
        public ApiChannel(
            IHttpTransport transport, NetworkSettings settings, INetworkTime time, Backoff backoff = null)
        {
            this.transport = transport;
            this.settings = settings;
            this.time = time;
            this.backoff = backoff ?? new Backoff();
        }

        /// <summary>Raised after every attempt, for logs and diagnostics.</summary>
        public event Action<ApiCallRecord> Completed;

        /// <summary>Sends a request.</summary>
        /// <param name="request">Request to send.</param>
        /// <param name="accessToken">Token of the player, or null.</param>
        /// <param name="cancel">Gives up.</param>
        /// <returns>The answer. An answer without content becomes an empty object.</returns>
        /// <exception cref="ApiException">The request did not succeed.</exception>
        public async Task<JObject> SendAsync(
            ApiRequest request, string accessToken, CancellationToken cancel)
        {
            for (int attempt = 1; ; attempt++)
            {
                TimeSpan pause;
                try
                {
                    return await SendOnceAsync(request, accessToken, attempt, cancel);
                }
                catch (ApiException error) when (
                    request.IsRepeatable && IsWorthRepeating(error) && attempt <= settings.quickRetries)
                {
                    pause = backoff.Next(
                        attempt, settings.firstPause, settings.longestQuickPause, error.RetryAfter);
                    if (pause.TotalSeconds > settings.longestQuickPause)
                    {
                        // The server wants a long break. The player should hear that now.
                        throw;
                    }
                }

                await time.Delay(pause, cancel);
            }
        }

        private async Task<JObject> SendOnceAsync(
            ApiRequest request, string accessToken, int attempt, CancellationToken cancel)
        {
            DateTimeOffset start = time.Now;
            ApiException failure = null;
            try
            {
                var call = new HttpCall(request.Method, request.Path, request.Body, accessToken);
                return Interpret(await transport.SendAsync(call, cancel));
            }
            catch (ApiException error)
            {
                failure = error;
                throw;
            }
            finally
            {
                if (failure != null || !cancel.IsCancellationRequested)
                {
                    Completed?.Invoke(new ApiCallRecord(
                        request.Method, request.Route, attempt, time.Now - start, failure));
                }
            }
        }

        // After a full timeout the player has waited long enough.
        private static bool IsWorthRepeating(ApiException error)
        {
            return error.IsTemporary && error.Kind != FailureKind.Timeout;
        }

        private static JObject Interpret(HttpReply reply)
        {
            if (reply.Status >= 200 && reply.Status < 300)
            {
                return reply.Status == 204 ? new JObject() : Json.Parse(reply.Body);
            }

            // Only an error in the shape of this API counts as its decision. A proxy or a hotel
            // network also answers with 403 or 404, and a run must not be thrown away for that.
            string code = null;
            string requestId = null;
            try
            {
                JObject error = Json.Object(Json.Parse(reply.Body), "error");
                code = Json.Text(error, "code");
                requestId = Json.OptionalText(error, "request_id");
            }
            catch (ApiException)
            {
                code = null;
            }

            FailureKind kind = KindOf(reply.Status, code != null);
            throw new ApiException(
                kind, code ?? $"http_{reply.Status}", reply.Status, reply.RetryAfter, requestId);
        }

        private static FailureKind KindOf(int status, bool fromApi)
        {
            if (status >= 500)
            {
                return FailureKind.ServerBusy;
            }

            if (status == 429)
            {
                return FailureKind.RateLimited;
            }

            if (!fromApi || status < 400)
            {
                return FailureKind.BadResponse;
            }

            return status == 401 ? FailureKind.SignedOut : FailureKind.Refused;
        }
    }
}
