using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network.Auth;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network
{
    /// <summary>Sends requests for the signed-in player or for nobody.</summary>
    public sealed class ApiClient
    {
        private readonly ApiChannel channel;
        private readonly AuthSession session;

        /// <summary>Creates the client.</summary>
        /// <param name="channel">Channel to the server.</param>
        /// <param name="session">Sign-in to use.</param>
        public ApiClient(ApiChannel channel, AuthSession session)
        {
            this.channel = channel;
            this.session = session;
        }

        /// <summary>Sends a request and renews the token once if the server refuses it.</summary>
        /// <param name="request">Request to send.</param>
        /// <param name="cancel">Gives up.</param>
        /// <returns>The answer.</returns>
        /// <exception cref="ApiException">The request did not succeed.</exception>
        public async Task<JObject> SendAsync(ApiRequest request, CancellationToken cancel)
        {
            if (!request.NeedsSignIn)
            {
                return await channel.SendAsync(request, null, cancel);
            }

            string token = await session.GetAccessTokenAsync(null, cancel);
            try
            {
                return await channel.SendAsync(request, token, cancel);
            }
            catch (ApiException error) when (error.Kind == FailureKind.SignedOut)
            {
                // Refused before anything happened, so even a change can be sent again.
                token = await session.GetAccessTokenAsync(token, cancel);
            }

            return await channel.SendAsync(request, token, cancel);
        }
    }
}
