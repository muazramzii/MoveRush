using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network
{
    /// <summary>A request to the API before a token is added.</summary>
    public sealed class ApiRequest
    {
        private const string Root = "/api/v1";

        private ApiRequest(string method, string path, string body, bool signedIn, bool repeatable)
        {
            Method = method;
            Path = Root + path;
            Body = body;
            NeedsSignIn = signedIn;
            IsRepeatable = repeatable;
        }

        /// <summary>HTTP method.</summary>
        public string Method { get; }

        /// <summary>Path and query.</summary>
        public string Path { get; }

        /// <summary>JSON text or null.</summary>
        public string Body { get; }

        /// <summary>True when the request acts for a player.</summary>
        public bool NeedsSignIn { get; }

        /// <summary>True when sending it twice has the same effect as sending it once.</summary>
        public bool IsRepeatable { get; }

        /// <summary>Path without the query, safe for logs.</summary>
        public string Route
        {
            get
            {
                int query = Path.IndexOf('?');
                return query < 0 ? Path : Path.Substring(0, query);
            }
        }

        /// <summary>Reads something. Reading can always be repeated.</summary>
        /// <param name="path">Path below the API root.</param>
        /// <param name="signedIn">Whether a player must be signed in.</param>
        /// <returns>The request.</returns>
        public static ApiRequest Get(string path, bool signedIn = false)
        {
            return new ApiRequest("GET", path, null, signedIn, true);
        }

        /// <summary>Changes something. It is sent once, and the caller decides about another try.</summary>
        /// <param name="path">Path below the API root.</param>
        /// <param name="body">Content, or null.</param>
        /// <param name="signedIn">Whether a player must be signed in.</param>
        /// <returns>The request.</returns>
        public static ApiRequest Post(string path, JObject body, bool signedIn)
        {
            return new ApiRequest("POST", path, body?.ToString(Formatting.None), signedIn, false);
        }
    }
}
