using System.Threading;
using System.Threading.Tasks;

namespace MoveRush.Network.Http
{
    /// <summary>Carries requests to the server. Tests replace it with scripted answers.</summary>
    public interface IHttpTransport
    {
        /// <summary>Sends one request once.</summary>
        /// <param name="call">Request to send.</param>
        /// <param name="cancel">Gives up waiting.</param>
        /// <returns>The answer, whatever its status is.</returns>
        /// <exception cref="ApiException">No answer arrived.</exception>
        Task<HttpReply> SendAsync(HttpCall call, CancellationToken cancel);
    }
}
