namespace MoveRush.Network
{
    /// <summary>What the game can do about a failed request.</summary>
    public enum FailureKind
    {
        /// <summary>No connection to the server.</summary>
        Offline,

        /// <summary>The server did not answer in time.</summary>
        Timeout,

        /// <summary>Nobody is signed in, or the sign-in is no longer valid.</summary>
        SignedOut,

        /// <summary>Too many requests. The server says when to come back.</summary>
        RateLimited,

        /// <summary>The server cannot answer at the moment.</summary>
        ServerBusy,

        /// <summary>
        /// Something answered, but not this API: a hotel sign-in page, a proxy, or a broken reply.
        /// </summary>
        BadResponse,

        /// <summary>The server understood the request and said no. Repeating it changes nothing.</summary>
        Refused
    }
}
