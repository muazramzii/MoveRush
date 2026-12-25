using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network.Storage;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network.Boards
{
    /// <summary>
    /// Reads leaderboards. Without a connection it returns the last known page and marks it as old.
    /// Use it from one thread.
    /// </summary>
    public sealed class LeaderboardService
    {
        private readonly ApiClient client;
        private readonly ITextStore store;
        private readonly NetworkSettings settings;
        private readonly INetworkTime time;
        private readonly List<JObject> cache = new List<JObject>();

        /// <summary>Creates the service and loads the pages of an earlier start.</summary>
        /// <param name="client">Client to send with.</param>
        /// <param name="store">Where pages are kept. They hold public data only.</param>
        /// <param name="settings">Limits.</param>
        /// <param name="time">Clock.</param>
        public LeaderboardService(
            ApiClient client, ITextStore store, NetworkSettings settings, INetworkTime time)
        {
            this.client = client;
            this.store = store;
            this.settings = settings;
            this.time = time;
            Load();
        }

        /// <summary>Reads a page.</summary>
        /// <param name="query">Which board.</param>
        /// <param name="cancel">Gives up.</param>
        /// <returns>The page, fresh or marked as old.</returns>
        /// <exception cref="ApiException">It failed, and no earlier page is known.</exception>
        public async Task<BoardPage> GetPageAsync(BoardQuery query, CancellationToken cancel)
        {
            try
            {
                JObject answer = await client.SendAsync(ApiRequest.Get(query.PagePath), cancel);
                BoardPage page = ReadPage(answer, time.Now, false);
                Remember(query.PagePath, answer);
                return page;
            }
            catch (ApiException error) when (error.IsTemporary)
            {
                JObject known = cache.Find(item => (string)item["path"] == query.PagePath);
                if (known == null)
                {
                    throw;
                }

                return ReadPage(Json.Object(known, "page"), Json.Time(known, "fetched"), true);
            }
        }

        /// <summary>Reads the own rank. It is not kept, because an old rank would mislead.</summary>
        /// <param name="query">Which board.</param>
        /// <param name="cancel">Gives up.</param>
        /// <returns>The standing.</returns>
        public async Task<BoardStanding> GetStandingAsync(BoardQuery query, CancellationToken cancel)
        {
            JObject answer = await client.SendAsync(ApiRequest.Get(query.StandingPath, true), cancel);
            return new BoardStanding(
                answer["me"] is JObject me ? BoardEntry.Read(me) : null,
                BoardEntry.ReadList(answer, "nearby"));
        }

        private static BoardPage ReadPage(JObject source, DateTimeOffset fetched, bool isStale)
        {
            return new BoardPage(
                Json.OptionalText(source, "challenge_id"),
                BoardEntry.ReadList(source, "items"),
                Json.OptionalText(source, "next_cursor"),
                fetched,
                isStale);
        }

        private void Remember(string path, JObject page)
        {
            cache.RemoveAll(item => (string)item["path"] == path);
            cache.Add(new JObject
            {
                ["path"] = path,
                ["fetched"] = time.Now.ToString("O", CultureInfo.InvariantCulture),
                ["page"] = page
            });
            if (cache.Count > settings.mostCachedBoards)
            {
                cache.RemoveAt(0);
            }

            try
            {
                store.Write(new JObject { ["boards"] = new JArray(cache) }.ToString(Formatting.None));
            }
            catch (Exception error) when (error is IOException || error is UnauthorizedAccessException)
            {
                // Only a copy for offline use. The page itself has just arrived.
            }
        }

        private void Load()
        {
            try
            {
                string text = store.Read();
                if (text == null)
                {
                    return;
                }

                foreach (JObject item in Json.List(Json.Parse(text), "boards").OfType<JObject>())
                {
                    ReadPage(Json.Object(item, "page"), Json.Time(item, "fetched"), true);
                    Json.Text(item, "path");
                    cache.Add(item);
                }
            }
            catch (Exception error) when (
                error is ApiException || error is IOException || error is UnauthorizedAccessException)
            {
                // A damaged copy is worth nothing: the next answer replaces it.
                cache.Clear();
            }
        }
    }
}
