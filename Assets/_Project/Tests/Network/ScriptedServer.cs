using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network;
using MoveRush.Network.Http;

namespace MoveRush.Tests.Network
{
    /// <summary>Answers requests from a script and remembers what was asked.</summary>
    public sealed class ScriptedServer : IHttpTransport
    {
        private readonly Queue<Func<HttpCall, Task<HttpReply>>> script =
            new Queue<Func<HttpCall, Task<HttpReply>>>();

        public List<HttpCall> Calls { get; } = new List<HttpCall>();

        public IEnumerable<string> Paths => Calls.Select(call => call.Path);

        public int Unused => script.Count;

        public static string Error(string code)
        {
            return $"{{\"error\":{{\"code\":\"{code}\",\"message\":\"text\",\"request_id\":\"r1\"}}}}";
        }

        public static string TokenAnswer(int number, int seconds = 900)
        {
            return $"{{\"access_token\":\"access{number}\",\"refresh_token\":\"refresh{number}\","
                + $"\"expires_in\":{seconds},\"token_type\":\"Bearer\","
                + "\"player_id\":\"player\",\"display_name\":\"Runner\"}";
        }

        public ScriptedServer Reply(int status, string body = "{}", double? retryAfter = null)
        {
            TimeSpan? wait = retryAfter.HasValue ? TimeSpan.FromSeconds(retryAfter.Value) : (TimeSpan?)null;
            return Reply(_ => Task.FromResult(new HttpReply(status, body, wait)));
        }

        public ScriptedServer Refuse(int status, string code, double? retryAfter = null)
        {
            return Reply(status, Error(code), retryAfter);
        }

        public ScriptedServer Fail(FailureKind kind = FailureKind.Offline)
        {
            return Reply(_ => Task.FromException<HttpReply>(new ApiException(kind, "test")));
        }

        public ScriptedServer Reply(Func<HttpCall, Task<HttpReply>> answer)
        {
            script.Enqueue(answer);
            return this;
        }

        public Task<HttpReply> SendAsync(HttpCall call, CancellationToken cancel)
        {
            cancel.ThrowIfCancellationRequested();
            Calls.Add(call);
            if (script.Count == 0)
            {
                throw new InvalidOperationException($"Unexpected request: {call.Method} {call.Path}");
            }

            return script.Dequeue()(call);
        }
    }
}
