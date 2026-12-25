using System;

namespace MoveRush.Network
{
    /// <summary>
    /// What can be tuned about the connection. Times are in seconds. The fields are public so that a
    /// configuration asset can hold and show them. Nothing secret belongs in here.
    /// </summary>
    [Serializable]
    public sealed class NetworkSettings
    {
        /// <summary>Address of the server without a path. Only this computer may be used without TLS.</summary>
        public string serverAddress = "http://127.0.0.1:8420";

        /// <summary>Sent with every ranked run.</summary>
        public string clientBuild = "dev";

        /// <summary>Longest wait for one answer.</summary>
        public float timeout = 10f;

        /// <summary>Largest accepted answer in bytes.</summary>
        public int largestAnswer = 1024 * 1024;

        /// <summary>How often a harmless request is repeated right away.</summary>
        public int quickRetries = 2;

        /// <summary>First pause between two attempts. It doubles each time.</summary>
        public float firstPause = 0.5f;

        /// <summary>A player who waits for an answer is never kept longer than this between attempts.</summary>
        public float longestQuickPause = 3f;

        /// <summary>The access token is renewed this long before it ends.</summary>
        public float renewBefore = 60f;

        /// <summary>Longest pause between two attempts to submit a run that can still be ranked.</summary>
        public float longestPause = 60f;

        /// <summary>Longest pause once the ticket has ended and only a stored result can be fetched.</summary>
        public float longestLatePause = 600f;

        /// <summary>A run that never reached the server is given up after this time.</summary>
        public float keepRunsFor = 86400f;

        /// <summary>Most runs that wait for submission.</summary>
        public int mostWaitingRuns = 20;

        /// <summary>Most leaderboard pages kept for offline use.</summary>
        public int mostCachedBoards = 8;

        /// <summary>Checks the address and refuses to send passwords or tokens over an open line.</summary>
        /// <returns>The address to send requests to.</returns>
        public Uri ResolveServer()
        {
            if (!Uri.TryCreate(serverAddress, UriKind.Absolute, out Uri uri)
                || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp)
                || uri.UserInfo.Length > 0
                || uri.PathAndQuery != "/")
            {
                throw new InvalidOperationException("The server address is not a plain http or https address.");
            }

            if (uri.Scheme == Uri.UriSchemeHttp && !uri.IsLoopback)
            {
                throw new InvalidOperationException("A server on another computer needs https.");
            }

            return uri;
        }
    }
}
