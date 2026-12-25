using System;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace MoveRush.Network.Http
{
    /// <summary>Real connection to the server.</summary>
    public sealed class HttpClientTransport : IHttpTransport, IDisposable
    {
        private readonly HttpClient client;
        private readonly TimeSpan timeout;
        private readonly int largestAnswer;

        /// <summary>Creates the connection. Nothing is sent yet.</summary>
        /// <param name="settings">Address and limits.</param>
        public HttpClientTransport(NetworkSettings settings)
        {
            // A redirect would carry the token to an address that nobody checked.
            var handler = new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false };
            client = new HttpClient(handler)
            {
                BaseAddress = settings.ResolveServer(),
                Timeout = Timeout.InfiniteTimeSpan
            };
            client.DefaultRequestHeaders.UserAgent.ParseAdd("MoveRush");
            client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
            timeout = TimeSpan.FromSeconds(settings.timeout);
            largestAnswer = settings.largestAnswer;
        }

        /// <inheritdoc />
        public async Task<HttpReply> SendAsync(HttpCall call, CancellationToken cancel)
        {
            using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancel);
            limit.CancelAfter(timeout);
            using HttpRequestMessage request = Build(call);
            try
            {
                using HttpResponseMessage response = await client
                    .SendAsync(request, HttpCompletionOption.ResponseHeadersRead, limit.Token)
                    .ConfigureAwait(false);
                string body = await ReadAsync(response.Content, limit.Token).ConfigureAwait(false);
                return new HttpReply((int)response.StatusCode, body, WaitingTime(response.Headers));
            }
            catch (OperationCanceledException) when (cancel.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception error) when (limit.IsCancellationRequested && !(error is ApiException))
            {
                throw new ApiException(FailureKind.Timeout, "timeout", inner: error);
            }
            catch (Exception error) when (error is HttpRequestException || error is IOException)
            {
                throw new ApiException(FailureKind.Offline, "offline", inner: error);
            }
        }

        /// <summary>Closes the connection.</summary>
        public void Dispose() => client.Dispose();

        private static HttpRequestMessage Build(HttpCall call)
        {
            var request = new HttpRequestMessage(
                new HttpMethod(call.Method), new Uri(call.Path, UriKind.Relative));
            if (call.Body != null)
            {
                request.Content = new StringContent(call.Body, Encoding.UTF8, "application/json");
            }

            if (call.AccessToken != null)
            {
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", call.AccessToken);
            }

            return request;
        }

        private static TimeSpan? WaitingTime(HttpResponseHeaders headers)
        {
            TimeSpan? wait = headers.RetryAfter?.Delta;
            return wait > TimeSpan.Zero ? wait : null;
        }

        private async Task<string> ReadAsync(HttpContent content, CancellationToken cancel)
        {
            using Stream stream = await content.ReadAsStreamAsync().ConfigureAwait(false);
            using var text = new MemoryStream();
            var buffer = new byte[8192];
            int count;
            while ((count = await stream.ReadAsync(buffer, 0, buffer.Length, cancel).ConfigureAwait(false)) > 0)
            {
                if (text.Length + count > largestAnswer)
                {
                    throw new ApiException(FailureKind.BadResponse, "answer_too_large");
                }

                text.Write(buffer, 0, count);
            }

            return Encoding.UTF8.GetString(text.GetBuffer(), 0, (int)text.Length);
        }
    }
}
