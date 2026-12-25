using System;

namespace MoveRush.Network.Http
{
    /// <summary>One answer, not yet interpreted.</summary>
    public sealed class HttpReply
    {
        /// <summary>Creates the answer.</summary>
        /// <param name="status">HTTP status.</param>
        /// <param name="body">Text of the answer.</param>
        /// <param name="retryAfter">Waiting time that the server asked for.</param>
        public HttpReply(int status, string body, TimeSpan? retryAfter = null)
        {
            Status = status;
            Body = body ?? string.Empty;
            RetryAfter = retryAfter;
        }

        /// <summary>HTTP status.</summary>
        public int Status { get; }

        /// <summary>Text of the answer. Untrusted.</summary>
        public string Body { get; }

        /// <summary>Waiting time that the server asked for.</summary>
        public TimeSpan? RetryAfter { get; }
    }
}
