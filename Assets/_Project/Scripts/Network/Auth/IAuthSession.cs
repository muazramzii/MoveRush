using System;
using System.Threading;
using System.Threading.Tasks;

namespace MoveRush.Network.Auth
{
    /// <summary>Who is signed in on this device. Playing offline needs nobody.</summary>
    public interface IAuthSession
    {
        /// <summary>Raised after signing in, signing out, or losing the sign-in.</summary>
        event Action Changed;

        /// <summary>True while a player is signed in.</summary>
        bool IsSignedIn { get; }

        /// <summary>Identifier of the player, or null.</summary>
        string PlayerId { get; }

        /// <summary>Public name of the player, or null.</summary>
        string DisplayName { get; }

        /// <summary>Creates an account and signs in.</summary>
        /// <param name="username">Private name for signing in.</param>
        /// <param name="password">Password. It is not kept.</param>
        /// <param name="displayName">Public name.</param>
        /// <param name="cancel">Gives up.</param>
        /// <returns>Completes when signed in.</returns>
        Task RegisterAsync(string username, string password, string displayName, CancellationToken cancel);

        /// <summary>Signs in.</summary>
        /// <param name="username">Private name for signing in.</param>
        /// <param name="password">Password. It is not kept.</param>
        /// <param name="cancel">Gives up.</param>
        /// <returns>Completes when signed in.</returns>
        Task SignInAsync(string username, string password, CancellationToken cancel);

        /// <summary>Signs out here at once and tells the server if it can be reached.</summary>
        /// <param name="cancel">Gives up telling the server.</param>
        /// <returns>Completes when the server was told or could not be reached.</returns>
        Task SignOutAsync(CancellationToken cancel);
    }
}
