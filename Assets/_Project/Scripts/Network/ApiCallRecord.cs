using System;

namespace MoveRush.Network
{
    /// <summary>
    /// What may be logged about a request. It has no room for bodies, tokens, names or queries, so
    /// they cannot end up in a log by accident.
    /// </summary>
    public sealed class ApiCallRecord
    {
        /// <summary>Creates the record.</summary>
        /// <param name="method">HTTP method.</param>
        /// <param name="route">Path without the query.</param>
        /// <param name="attempt">Number of the attempt, starting at one.</param>
        /// <param name="duration">Time until the answer or the failure.</param>
        /// <param name="failure">Failure, or null.</param>
        public ApiCallRecord(string method, string route, int attempt, TimeSpan duration, ApiException failure)
        {
            Method = method;
            Route = route;
            Attempt = attempt;
            Duration = duration;
            Failure = failure?.Kind;
            Code = failure?.Code;
            RequestId = failure?.RequestId;
        }

        /// <summary>HTTP method.</summary>
        public string Method { get; }

        /// <summary>Path without the query.</summary>
        public string Route { get; }

        /// <summary>Number of the attempt, starting at one.</summary>
        public int Attempt { get; }

        /// <summary>Time until the answer or the failure.</summary>
        public TimeSpan Duration { get; }

        /// <summary>Kind of failure, or null after a success.</summary>
        public FailureKind? Failure { get; }

        /// <summary>Stable code of the failure, or null.</summary>
        public string Code { get; }

        /// <summary>Identifier to find the request in the server log.</summary>
        public string RequestId { get; }

        /// <inheritdoc />
        public override string ToString()
        {
            string result = Failure.HasValue ? $"{Failure} {Code} {RequestId}".TrimEnd() : "ok";
            return $"{Method} {Route} #{Attempt} {Duration.TotalMilliseconds:0} ms {result}";
        }
    }
}
