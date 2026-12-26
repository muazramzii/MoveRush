using System;
using System.IO;
using System.Net;
using System.Net.WebSockets;
using System.Threading.Tasks;

namespace MoveRush.Tools.Playtest
{
    /// <summary>Serves the page and plays one game for every page that connects.</summary>
    internal static class Program
    {
        private const string Address = "http://localhost:5180";

        private static async Task<int> Main(string[] arguments)
        {
            if (arguments.Length != 0 && arguments.Length != 3)
            {
                Console.Error.WriteLine("Usage: Playtest [python networks.py folder-with-the-models]");
                return 2;
            }

            using var listener = new HttpListener();
            listener.Prefixes.Add(Address + "/");
            listener.Start();
            Console.WriteLine($"Open {Address} in a browser. {(arguments.Length == 0 ? "Keyboard only." : "Webcam and keyboard.")}");
            while (true)
            {
                _ = Answer(await listener.GetContextAsync(), arguments);
            }
        }

        private static async Task Answer(HttpListenerContext context, string[] networks)
        {
            try
            {
                if (!context.Request.IsWebSocketRequest)
                {
                    SendFile(context);
                    return;
                }

                // Any website may try to connect to this computer. Only the own page may play.
                if (context.Request.Headers["Origin"] != Address)
                {
                    context.Response.StatusCode = 403;
                    context.Response.Close();
                    return;
                }

                HttpListenerWebSocketContext connection =
                    await context.AcceptWebSocketAsync(null, 1 << 16, TimeSpan.FromSeconds(20));
                using WebSocket socket = connection.WebSocket;
                using var game = new Game(networks);
                await new Connection(socket, game).Run();
            }
            catch (Exception problem) when (problem is WebSocketException || problem is HttpListenerException || problem is IOException)
            {
                Console.WriteLine("Connection closed: " + problem.Message);
            }
        }

        private static void SendFile(HttpListenerContext context)
        {
            (string File, string Type) found = context.Request.Url.AbsolutePath switch
            {
                "/" => ("index.html", "text/html; charset=utf-8"),
                "/style.css" => ("style.css", "text/css; charset=utf-8"),
                "/app.js" => ("app.js", "text/javascript; charset=utf-8"),
                "/track.js" => ("track.js", "text/javascript; charset=utf-8"),
                _ => (null, null)
            };
            using HttpListenerResponse response = context.Response;
            response.Headers["Cache-Control"] = "no-store";
            if (found.File == null)
            {
                response.StatusCode = 404;
                return;
            }

            byte[] bytes = File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "page", found.File));
            response.ContentType = found.Type;
            response.OutputStream.Write(bytes, 0, bytes.Length);
        }
    }
}
