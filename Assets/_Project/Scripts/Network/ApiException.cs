using System;

namespace MoveRush.Network
{
    /// <summary>A request that did not succeed, in terms the game can act on.</summary>
    public sealed class ApiException : Exception
    {
        /// <summary>Creates the exception.</summary>
        /// <param name="kind">What went wrong.</param>
        /// <param name="code">Stable code of the server, or a local one.</param>
        /// <param name="status">HTTP status, or zero without an answer.</param>
        /// <param name="retryAfter">Waiting time that the server asked for.</param>
        /// <param name="requestId">Identifier to find the request in the server log.</param>
        /// <param name="inner">Cause, if there is one.</param>
        public ApiException(
            FailureKind kind,
            string code,
            int status = 0,
            TimeSpan? retryAfter = null,
            string requestId = null,
            Exception inner = null)
            : base($"{kind}: {code}", inner)
        {
            Kind = kind;
            Code = code;
            Status = status;
            RetryAfter = retryAfter;
            RequestId = requestId;
        }

        /// <summary>What went wrong.</summary>
        public FailureKind Kind { get; }

        /// <summary>Stable code, meant as a key for translated messages.</summary>
        public string Code { get; }

        /// <summary>HTTP status, or zero without an answer.</summary>
        public int Status { get; }

        /// <summary>Waiting time that the server asked for.</summary>
        public TimeSpan? RetryAfter { get; }

        /// <summary>Identifier to find the request in the server log.</summary>
        public string RequestId { get; }

        /// <summary>True when the same request can succeed later.</summary>
        public bool IsTemporary => Kind != FailureKind.Refused && Kind != FailureKind.SignedOut;
    }
}
