using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network;
using MoveRush.Network.Http;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>The real connection against a small server on this computer.</summary>
    public sealed class HttpClientTransportTests
    {
        [Test]
        public async Task RequestAndAnswerArriveComplete()
        {
            string body = "{\"name\":\"Zoë\"}";
            using var server = new OneAnswerServer(Answer("429 Too Many Requests", body, "Retry-After: 7\r\n"));
            using var transport = new HttpClientTransport(server.Settings());
            HttpReply reply = await transport.SendAsync(
                new HttpCall("POST", "/api/v1/x?y=1", "{\"a\":\"ü\"}", "token"), default);
            Assert.That(reply.Status, Is.EqualTo(429));
            Assert.That(reply.Body, Is.EqualTo(body));
            Assert.That(reply.RetryAfter, Is.EqualTo(TimeSpan.FromSeconds(7)));

            string request = await server.Request;
            Assert.That(request, Does.StartWith("POST /api/v1/x?y=1 HTTP/1.1\r\n"));
            Assert.That(request, Does.Contain("Authorization: Bearer token"));
            Assert.That(request, Does.Contain("{\"a\":\"ü\"}"));
        }

        [Test]
        public async Task ClosedPortMeansOffline()
        {
            var listener = new TcpListener(IPAddress.Loopback, 0);
            listener.Start();
            int port = ((IPEndPoint)listener.LocalEndpoint).Port;
            listener.Stop();
            using var transport = new HttpClientTransport(
                new NetworkSettings { serverAddress = $"http://127.0.0.1:{port}" });
            ApiException error = await TestClient.Failure(transport.SendAsync(Read(), default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.Offline));
        }

        [TestCase(null)]
        [TestCase("HTTP/1.1 200 OK\r\nContent-Length: 50\r\n\r\n{\"half\":")]
        public async Task SilentServerRunsIntoTheTimeout(string beginning)
        {
            using var server = new OneAnswerServer(beginning, true);
            NetworkSettings settings = server.Settings();
            settings.timeout = 0.3f;
            using var transport = new HttpClientTransport(settings);
            var clock = Stopwatch.StartNew();
            ApiException error = await TestClient.Failure(transport.SendAsync(Read(), default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.Timeout));
            Assert.That(clock.Elapsed.TotalSeconds, Is.LessThan(5));
        }

        [Test]
        public void CancellingIsNotReportedAsAFailure()
        {
            using var server = new OneAnswerServer(null, true);
            using var transport = new HttpClientTransport(server.Settings());
            using var stop = new CancellationTokenSource(100);
            Assert.That(
                async () => await transport.SendAsync(Read(), stop.Token),
                Throws.InstanceOf<OperationCanceledException>());
        }

        [Test]
        public async Task HugeAnswerIsCutOff()
        {
            using var server = new OneAnswerServer(Answer("200 OK", new string('x', 50000)));
            NetworkSettings settings = server.Settings();
            settings.largestAnswer = 10000;
            using var transport = new HttpClientTransport(settings);
            ApiException error = await TestClient.Failure(transport.SendAsync(Read(), default));
            Assert.That(error.Code, Is.EqualTo("answer_too_large"));
        }

        [Test]
        public async Task RedirectsAreNotFollowed()
        {
            using var other = new OneAnswerServer(Answer("200 OK", "{}"));
            string location = $"Location: {other.Settings().serverAddress}/steal\r\n";
            using var server = new OneAnswerServer(Answer("302 Found", string.Empty, location));
            using var transport = new HttpClientTransport(server.Settings());
            HttpReply reply = await transport.SendAsync(Read(), default);
            Assert.That(reply.Status, Is.EqualTo(302));
            Assert.That(other.Request.IsCompleted, Is.False);
        }

        [TestCase("http://127.0.0.1:8000", true)]
        [TestCase("http://localhost:8000", true)]
        [TestCase("https://example.test", true)]
        [TestCase("http://example.test", false)]
        [TestCase("http://192.168.1.5:8000", false)]
        [TestCase("https://name:word@example.test", false)]
        [TestCase("https://example.test/path", false)]
        [TestCase("ftp://example.test", false)]
        [TestCase("", false)]
        public void AddressMustProtectPasswords(string address, bool accepted)
        {
            var settings = new NetworkSettings { serverAddress = address };
            if (accepted)
            {
                Assert.That(settings.ResolveServer().Host, Is.Not.Empty);
            }
            else
            {
                Assert.That(() => settings.ResolveServer(), Throws.InvalidOperationException);
            }
        }

        private static HttpCall Read() => new HttpCall("GET", "/api/v1/x", null, "token");

        private static string Answer(string status, string body, string headers = "")
        {
            int length = Encoding.UTF8.GetByteCount(body);
            return $"HTTP/1.1 {status}\r\nContent-Length: {length}\r\nConnection: close\r\n{headers}\r\n{body}";
        }

        /// <summary>Accepts one connection, sends a fixed text, and can then fall silent.</summary>
        private sealed class OneAnswerServer : IDisposable
        {
            private readonly TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
            private readonly TaskCompletionSource<string> request = new TaskCompletionSource<string>();
            private TcpClient connection;

            public OneAnswerServer(string answer, bool stayOpen = false)
            {
                listener.Start();
                _ = ServeAsync(answer, stayOpen);
            }

            public Task<string> Request => request.Task;

            public NetworkSettings Settings()
            {
                return new NetworkSettings { serverAddress = $"http://{listener.LocalEndpoint}" };
            }

            public void Dispose()
            {
                listener.Stop();
                connection?.Dispose();
            }

            private async Task ServeAsync(string answer, bool stayOpen)
            {
                try
                {
                    connection = await listener.AcceptTcpClientAsync();
                    NetworkStream stream = connection.GetStream();
                    var buffer = new byte[16384];
                    string text = string.Empty;
                    while (!IsComplete(text))
                    {
                        int count = await stream.ReadAsync(buffer, 0, buffer.Length);
                        if (count == 0)
                        {
                            break;
                        }

                        text += Encoding.UTF8.GetString(buffer, 0, count);
                    }

                    request.TrySetResult(text);
                    byte[] bytes = Encoding.UTF8.GetBytes(answer ?? string.Empty);
                    await stream.WriteAsync(bytes, 0, bytes.Length);
                    if (!stayOpen)
                    {
                        connection.Client.Shutdown(SocketShutdown.Send);
                    }
                }
                catch (Exception error) when (
                    error is IOException || error is SocketException || error is ObjectDisposedException
                    || error is InvalidOperationException)
                {
                    // The test closed the server.
                }
            }

            private static bool IsComplete(string text)
            {
                int end = text.IndexOf("\r\n\r\n", StringComparison.Ordinal);
                return end >= 0 && (text.StartsWith("GET", StringComparison.Ordinal) || text.EndsWith("}", StringComparison.Ordinal));
            }
        }
    }
}
