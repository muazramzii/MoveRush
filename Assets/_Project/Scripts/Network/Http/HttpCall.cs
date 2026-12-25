namespace MoveRush.Network.Http
{
    /// <summary>One request as it goes over the line.</summary>
    public sealed class HttpCall
    {
        /// <summary>Creates the request.</summary>
        /// <param name="method">HTTP method.</param>
        /// <param name="path">Path and query, starting with a slash.</param>
        /// <param name="body">JSON text, or null.</param>
        /// <param name="accessToken">Token of the player, or null.</param>
        public HttpCall(string method, string path, string body, string accessToken)
        {
            Method = method;
            Path = path;
            Body = body;
            AccessToken = accessToken;
        }

        /// <summary>HTTP method.</summary>
        public string Method { get; }

        /// <summary>Path and query.</summary>
        public string Path { get; }

        /// <summary>JSON text, or null. Can hold a password, so it must never be logged.</summary>
        public string Body { get; }

        /// <summary>Token of the player, or null. Must never be logged.</summary>
        public string AccessToken { get; }
    }
}
