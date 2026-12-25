using System;
using System.Threading;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network.Auth
{
    /// <summary>
    /// Holds the tokens in memory only, and renews them. A refresh token works once, and using it
    /// twice ends the session on the server, so all callers share one renewal.
    /// </summary>
    public sealed class AuthSession : IAuthSession
    {
        private readonly ApiChannel channel;
        private readonly NetworkSettings settings;
        private readonly INetworkTime time;
        private readonly object gate = new object();

        private Tokens tokens;
        private Task<string> renewal;

        /// <summary>Creates a session with nobody signed in.</summary>
        /// <param name="channel">Channel to the server.</param>
        /// <param name="settings">Limits.</param>
        /// <param name="time">Clock.</param>
        public AuthSession(ApiChannel channel, NetworkSettings settings, INetworkTime time)
        {
            this.channel = channel;
            this.settings = settings;
            this.time = time;
        }

        /// <inheritdoc />
        public event Action Changed;

        /// <inheritdoc />
        public bool IsSignedIn => tokens != null;

        /// <inheritdoc />
        public string PlayerId => tokens?.PlayerId;

        /// <inheritdoc />
        public string DisplayName => tokens?.DisplayName;

        /// <inheritdoc />
        public Task RegisterAsync(
            string username, string password, string displayName, CancellationToken cancel)
        {
            var body = new JObject
            {
                ["username"] = username,
                ["password"] = password,
                ["display_name"] = displayName
            };
            return OpenAsync("/auth/register", body, cancel);
        }

        /// <inheritdoc />
        public Task SignInAsync(string username, string password, CancellationToken cancel)
        {
            var body = new JObject { ["username"] = username, ["password"] = password };
            return OpenAsync("/auth/login", body, cancel);
        }

        /// <inheritdoc />
        public async Task SignOutAsync(CancellationToken cancel)
        {
            Tokens old = tokens;
            if (old == null)
            {
                return;
            }

            Replace(old, null);
            try
            {
                await channel.SendAsync(
                    ApiRequest.Post("/auth/logout", null, true), old.Access, cancel);
            }
            catch (ApiException)
            {
                // The tokens are gone from this device either way. The channel has reported the
                // failure, and the server ends the session when it expires.
            }
        }

        /// <summary>Gives a token that is valid for the next request.</summary>
        /// <param name="rejected">Token that the server just refused, or null.</param>
        /// <param name="cancel">Stops waiting. A renewal in progress continues for the others.</param>
        /// <returns>The access token.</returns>
        /// <exception cref="ApiException">Nobody is signed in, or the renewal failed.</exception>
        public Task<string> GetAccessTokenAsync(string rejected, CancellationToken cancel)
        {
            Task<string> shared;
            lock (gate)
            {
                if (tokens == null)
                {
                    throw new ApiException(FailureKind.SignedOut, "signed_out");
                }

                bool usable = tokens.Access != rejected
                    && time.Now < tokens.Ends - TimeSpan.FromSeconds(settings.renewBefore);
                if (usable)
                {
                    return Task.FromResult(tokens.Access);
                }

                if (renewal == null || renewal.IsCompleted)
                {
                    renewal = RenewAsync(tokens);
                }

                shared = renewal;
            }

            return WaitAsync(shared, cancel);
        }

        private static async Task<string> WaitAsync(Task<string> shared, CancellationToken cancel)
        {
            var stopped = new TaskCompletionSource<string>();
            using (cancel.Register(() => stopped.TrySetCanceled(cancel)))
            {
                return await await Task.WhenAny(shared, stopped.Task);
            }
        }

        private async Task<string> RenewAsync(Tokens old)
        {
            // Leaves the lock before anything else happens.
            await Task.Yield();
            try
            {
                var body = new JObject { ["refresh_token"] = old.Refresh };
                JObject answer = await channel.SendAsync(
                    ApiRequest.Post("/auth/refresh", body, false), null, CancellationToken.None);
                Tokens fresh = Read(answer, old.PlayerId, old.DisplayName);
                if (!Replace(old, fresh))
                {
                    throw new ApiException(FailureKind.SignedOut, "signed_out");
                }

                return fresh.Access;
            }
            catch (ApiException error) when (!error.IsTemporary)
            {
                Replace(old, null);
                throw;
            }
        }

        private async Task OpenAsync(string path, JObject body, CancellationToken cancel)
        {
            Tokens before = tokens;
            JObject answer = await channel.SendAsync(ApiRequest.Post(path, body, false), null, cancel);
            Tokens opened = Read(answer, Json.Text(answer, "player_id"), Json.Text(answer, "display_name"));
            if (!Replace(before, opened))
            {
                throw new ApiException(FailureKind.SignedOut, "sign_in_replaced");
            }
        }

        private Tokens Read(JObject answer, string playerId, string displayName)
        {
            return new Tokens(
                Json.Text(answer, "access_token"),
                Json.Text(answer, "refresh_token"),
                time.Now + TimeSpan.FromSeconds(Json.Number(answer, "expires_in", 1)),
                playerId,
                displayName);
        }

        // An answer can arrive after the player signed out or changed the account. It must not
        // bring the old sign-in back.
        private bool Replace(Tokens expected, Tokens next)
        {
            bool playerChanged;
            lock (gate)
            {
                if (tokens != expected)
                {
                    return false;
                }

                playerChanged = tokens?.PlayerId != next?.PlayerId;
                tokens = next;
            }

            if (playerChanged)
            {
                Changed?.Invoke();
            }

            return true;
        }

        private sealed class Tokens
        {
            public Tokens(
                string access, string refresh, DateTimeOffset ends, string playerId, string displayName)
            {
                Access = access;
                Refresh = refresh;
                Ends = ends;
                PlayerId = playerId;
                DisplayName = displayName;
            }

            public string Access { get; }

            public string Refresh { get; }

            public DateTimeOffset Ends { get; }

            public string PlayerId { get; }

            public string DisplayName { get; }
        }
    }
}
