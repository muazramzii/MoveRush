using System;
using System.IO;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace MoveRush.Tools.Playtest
{
    /// <summary>
    /// Talks to one page. Text messages are commands and binary ones are camera pictures. The page
    /// gets the state of the game about sixty times a second.
    /// </summary>
    internal sealed class Connection
    {
        private const int LargestMessage = 8 << 20;

        private readonly WebSocket socket;
        private readonly Game game;

        public Connection(WebSocket socket, Game game)
        {
            this.socket = socket;
            this.game = game;
        }

        public async Task Run()
        {
            using var stop = new CancellationTokenSource();
            Task sending = Send(stop.Token);
            try
            {
                await Receive();
            }
            finally
            {
                stop.Cancel();
                await sending;
            }
        }

        private async Task Receive()
        {
            var part = new byte[1 << 16];
            var message = new MemoryStream();
            while (true)
            {
                WebSocketReceiveResult result = await socket.ReceiveAsync(new ArraySegment<byte>(part), CancellationToken.None);
                if (result.MessageType == WebSocketMessageType.Close || message.Length + result.Count > LargestMessage)
                {
                    return;
                }

                message.Write(part, 0, result.Count);
                if (!result.EndOfMessage)
                {
                    continue;
                }

                byte[] bytes = message.ToArray();
                message.SetLength(0);
                if (result.MessageType == WebSocketMessageType.Binary)
                {
                    game.Show(bytes);
                }
                else
                {
                    game.Tell(Encoding.UTF8.GetString(bytes).Split(' '));
                }
            }
        }

        private async Task Send(CancellationToken stop)
        {
            using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(16));
            object course = null;
            try
            {
                while (await timer.WaitForNextTickAsync(stop))
                {
                    object state = game.Advance();
                    if (!ReferenceEquals(course, game.Course))
                    {
                        course = game.Course;
                        await Send(new { course }, stop);
                    }

                    await Send(state, stop);
                }
            }
            catch (Exception problem) when (problem is OperationCanceledException || problem is WebSocketException)
            {
                // The page was closed.
            }
        }

        private Task Send(object message, CancellationToken stop) => socket.SendAsync(
            new ArraySegment<byte>(JsonSerializer.SerializeToUtf8Bytes(message)), WebSocketMessageType.Text, true, stop);
    }
}
