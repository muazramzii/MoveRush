using System;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network;
using MoveRush.Network.Auth;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>The connection of a game, talking to a script.</summary>
    public sealed class TestClient
    {
        public TestClient()
        {
            Channel = new ApiChannel(Server, Settings, Time, new Backoff(new Random(1)));
            Session = new AuthSession(Channel, Settings, Time);
            Client = new ApiClient(Channel, Session);
        }

        public NetworkSettings Settings { get; } = new NetworkSettings();

        public ManualTime Time { get; } = new ManualTime();

        public ScriptedServer Server { get; } = new ScriptedServer();

        public ApiChannel Channel { get; }

        public AuthSession Session { get; }

        public ApiClient Client { get; }

        /// <summary>Waits for a request that must fail.</summary>
        public static async Task<ApiException> Failure(Task task)
        {
            try
            {
                await task;
            }
            catch (ApiException error)
            {
                return error;
            }

            Assert.Fail("The request succeeded.");
            return null;
        }

        public async Task<TestClient> SignIn(string player = "player")
        {
            Server.Reply(200, ScriptedServer.TokenAnswer(1).Replace("\"player\"", $"\"{player}\""));
            await Session.SignInAsync("name", "secret-password", CancellationToken.None);
            Server.Calls.Clear();
            return this;
        }
    }
}
