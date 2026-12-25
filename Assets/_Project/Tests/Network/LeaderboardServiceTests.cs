using System;
using System.Linq;
using System.Threading.Tasks;
using MoveRush.Network;
using MoveRush.Network.Boards;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>Fresh, old and hostile leaderboards.</summary>
    public sealed class LeaderboardServiceTests
    {
        private static readonly BoardQuery Week = new BoardQuery(Division.Motion);

        [Test]
        public async Task PageIsReadAndMarkedAsFresh()
        {
            var game = new TestClient();
            game.Server.Reply(200, Page("Runner", "\"next\""));
            BoardPage page = await Open(game, new MemoryStore()).GetPageAsync(Week, default);
            Assert.That(page.IsStale, Is.False);
            Assert.That(page.NextCursor, Is.EqualTo("next"));
            Assert.That(page.Entries.Single().Coins, Is.EqualTo(200));
            Assert.That(page.Entries.Single().Country, Is.Null);
            Assert.That(
                game.Server.Paths.Single(),
                Is.EqualTo("/api/v1/leaderboards?division=motion&scope=week&limit=50"));
        }

        [Test]
        public async Task WithoutAConnectionTheLastPageIsShownAsOldEvenAfterARestart()
        {
            var game = new TestClient();
            var store = new MemoryStore();
            DateTimeOffset fetched = game.Time.Now;
            game.Server.Reply(200, Page("Runner")).Fail().Fail().Fail();
            await Open(game, store).GetPageAsync(Week, default);
            game.Time.Pass(7200);
            BoardPage page = await Open(game, store).GetPageAsync(Week, default);
            Assert.That(page.IsStale, Is.True);
            Assert.That(page.Fetched, Is.EqualTo(fetched));
            Assert.That(page.ChallengeId, Is.EqualTo("week"));
            Assert.That(page.Entries.Single().DisplayName, Is.EqualTo("Runner"));
        }

        [Test]
        public async Task AnotherBoardIsNotShownInstead()
        {
            var game = new TestClient();
            LeaderboardService boards = Open(game, new MemoryStore());
            game.Server.Reply(200, Page("Runner")).Fail().Fail().Fail();
            await boards.GetPageAsync(Week, default);
            ApiException error = await TestClient.Failure(
                boards.GetPageAsync(new BoardQuery(Division.Keyboard), default));
            Assert.That(error.Kind, Is.EqualTo(FailureKind.Offline));
        }

        [Test]
        public async Task RefusalIsNotHiddenBehindAnOldPage()
        {
            var game = new TestClient();
            LeaderboardService boards = Open(game, new MemoryStore());
            game.Server.Reply(200, Page("Runner")).Refuse(400, "invalid_cursor");
            await boards.GetPageAsync(Week, default);
            ApiException error = await TestClient.Failure(boards.GetPageAsync(Week, default));
            Assert.That(error.Code, Is.EqualTo("invalid_cursor"));
        }

        [TestCase("<size=900>Big</size>", "size=900Big/size")]
        [TestCase("A\\u202Eevil", "Aevil")]
        [TestCase("Line\\nBreak", "LineBreak")]
        [TestCase("abcdefghijklmnopqrstuvwxyz", "abcdefghijklmnopqrst")]
        public async Task NamesCannotChangeTheScreen(string sent, string shown)
        {
            var game = new TestClient();
            game.Server.Reply(200, Page(sent));
            BoardPage page = await Open(game, new MemoryStore()).GetPageAsync(Week, default);
            Assert.That(page.Entries.Single().DisplayName, Is.EqualTo(shown));
        }

        [Test]
        public async Task DamagedCopyIsIgnored()
        {
            var game = new TestClient();
            game.Server.Reply(200, Page("Runner"));
            var store = new MemoryStore { Text = "{\"boards\":[{\"path\":7}]}" };
            BoardPage page = await Open(game, store).GetPageAsync(Week, default);
            Assert.That(page.IsStale, Is.False);
        }

        [Test]
        public async Task NumberOfKeptPagesIsLimited()
        {
            var game = new TestClient();
            var store = new MemoryStore();
            LeaderboardService boards = Open(game, store);
            for (int i = 0; i < 30; i++)
            {
                game.Server.Reply(200, Page("Runner"));
                await boards.GetPageAsync(new BoardQuery(Division.Motion, cursor: $"page{i}"), default);
            }

            Assert.That(store.Text.Split(new[] { "\"path\"" }, StringSplitOptions.None).Length - 1, Is.EqualTo(8));
        }

        [Test]
        public async Task OwnRankCanBeMissing()
        {
            TestClient game = await new TestClient().SignIn();
            LeaderboardService boards = Open(game, new MemoryStore());
            game.Server.Reply(200, "{\"challenge_id\":\"week\",\"me\":null,\"nearby\":[]}");
            BoardStanding standing = await boards.GetStandingAsync(
                new BoardQuery(Division.Motion, true, "MY"), default);
            Assert.That(standing.Me, Is.Null);
            Assert.That(
                game.Server.Paths.Single(),
                Is.EqualTo("/api/v1/leaderboards/me?division=motion&scope=all_time&country=MY"));
        }

        private static string Page(string name, string next = "null")
        {
            return $"{{\"challenge_id\":\"week\",\"next_cursor\":{next},\"items\":[{{\"rank\":1,"
                + $"\"display_name\":\"{name}\",\"country\":null,\"coins\":200,\"cleared\":9,\"best_combo\":5,"
                + "\"score\":20500,\"accepted_at\":\"2027-01-04T12:00:00Z\"}]}";
        }

        private static LeaderboardService Open(TestClient game, MemoryStore store)
        {
            return new LeaderboardService(game.Client, store, game.Settings, game.Time);
        }
    }
}
