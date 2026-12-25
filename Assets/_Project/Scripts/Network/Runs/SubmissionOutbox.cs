using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network.Auth;
using MoveRush.Network.Storage;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network.Runs
{
    /// <summary>
    /// Keeps finished runs until the server has decided about them, also across restarts. Sending a
    /// run twice is safe, because the server returns the stored result. Use it from one thread.
    /// </summary>
    public sealed class SubmissionOutbox
    {
        private const int FormatVersion = 1;
        private const double FirstPause = 2;

        private readonly ApiClient client;
        private readonly IAuthSession session;
        private readonly ITextStore store;
        private readonly NetworkSettings settings;
        private readonly INetworkTime time;
        private readonly Backoff backoff;
        private readonly List<WaitingRun> runs = new List<WaitingRun>();

        private Task sending;

        /// <summary>Creates the outbox and loads what an earlier start left behind.</summary>
        /// <param name="client">Client to send with.</param>
        /// <param name="session">Sign-in. Runs are only sent for the player who played them.</param>
        /// <param name="store">Where waiting runs are kept.</param>
        /// <param name="settings">Limits.</param>
        /// <param name="time">Clock.</param>
        /// <param name="backoff">Pauses between attempts.</param>
        public SubmissionOutbox(
            ApiClient client,
            IAuthSession session,
            ITextStore store,
            NetworkSettings settings,
            INetworkTime time,
            Backoff backoff = null)
        {
            this.client = client;
            this.session = session;
            this.store = store;
            this.settings = settings;
            this.time = time;
            this.backoff = backoff ?? new Backoff();
            Load();
        }

        /// <summary>Raised once for every run that needs no further attempt.</summary>
        public event Action<RunVerdict> Settled;

        /// <summary>Runs without an answer, oldest first.</summary>
        public IReadOnlyList<WaitingRun> Runs => runs;

        /// <summary>Why the list could not be read or written, or null. Runs stay in memory.</summary>
        public Exception StorageError { get; private set; }

        /// <summary>When to call <see cref="SendDueAsync"/> again, or null if nothing can be sent.</summary>
        public DateTimeOffset? NextAttempt
        {
            get
            {
                IEnumerable<WaitingRun> mine = runs.Where(IsMine);
                return mine.Any() ? mine.Min(run => run.NextAttempt) : (DateTimeOffset?)null;
            }
        }

        /// <summary>Takes a finished run.</summary>
        /// <param name="run">Run to submit.</param>
        public void Add(WaitingRun run)
        {
            if (runs.Any(other => other.Ticket.RunId == run.Ticket.RunId))
            {
                return;
            }

            runs.Add(run);
            Save();
            while (runs.Count > settings.mostWaitingRuns)
            {
                Settle(runs[0], RunVerdict.Without(runs[0].Ticket.RunId, VerdictKind.Expired, "too_many_waiting"));
            }
        }

        /// <summary>Makes all runs of the player due, for a button that says "try again".</summary>
        public void RetryNow()
        {
            foreach (WaitingRun run in runs.Where(IsMine))
            {
                run.WaitUntil(time.Now);
            }
        }

        /// <summary>
        /// Sends every run that is due. A second call while the first is busy joins it. Failures are
        /// not thrown: they postpone the run.
        /// </summary>
        /// <param name="cancel">Stops sending. The runs stay.</param>
        /// <returns>Completes when every due run had its attempt.</returns>
        public Task SendDueAsync(CancellationToken cancel)
        {
            if (sending == null || sending.IsCompleted)
            {
                sending = SendAllDueAsync(cancel);
            }

            return sending;
        }

        private async Task SendAllDueAsync(CancellationToken cancel)
        {
            // The list and the sign-in can change while an answer is on its way, so both are read
            // again for every run.
            bool goesOn = true;
            while (goesOn && FindDue() is WaitingRun run)
            {
                goesOn = await TrySendAsync(run, cancel);
            }

            // Last, because the clock of the computer can jump by years when it gets online.
            DropForgotten();
        }

        private WaitingRun FindDue()
        {
            return runs.Find(run => IsMine(run) && run.NextAttempt <= time.Now);
        }

        // Returns false when trying the next run makes no sense either.
        private async Task<bool> TrySendAsync(WaitingRun run, CancellationToken cancel)
        {
            string id = run.Ticket.RunId;
            try
            {
                ApiRequest request = ApiRequest.Post(
                    $"/runs/{Uri.EscapeDataString(id)}/finish", run.ToSubmission(), true);
                RunVerdict verdict = RunVerdict.Read(await client.SendAsync(request, cancel));
                Settle(run, verdict);
                return true;
            }
            catch (ApiException error) when (error.Kind == FailureKind.SignedOut)
            {
                // Usually the sign-in has ended, and the run waits for the player to come back. If the
                // player is still signed in, the server refuses even fresh tokens.
                if (IsMine(run))
                {
                    Postpone(run, error);
                }

                return false;
            }
            catch (ApiException error) when (error.IsTemporary || error.Code == "run_too_early")
            {
                Postpone(run, error);
                if (error.Kind != FailureKind.Offline && error.Kind != FailureKind.Timeout)
                {
                    return true;
                }

                // The others would fail in the same way, one timeout after another.
                foreach (WaitingRun other in runs.Where(other => IsMine(other) && other.NextAttempt < run.NextAttempt))
                {
                    other.WaitUntil(run.NextAttempt);
                }

                return false;
            }
            catch (ApiException error)
            {
                VerdictKind kind = error.Code == "run_expired" ? VerdictKind.Expired : VerdictKind.Refused;
                Settle(run, RunVerdict.Without(id, kind, error.Code));
                return true;
            }
        }

        private void Postpone(WaitingRun run, ApiException error)
        {
            // After the ticket has ended there is no hurry: the server either stored the result of an
            // attempt whose answer got lost, or it refuses the run.
            double longest = time.Now < run.Ticket.Ends ? settings.longestPause : settings.longestLatePause;
            TimeSpan pause = backoff.Next(run.Failures + 1, FirstPause, longest, error.RetryAfter);
            run.Postpone(error.Code, time.Now + pause);
        }

        private void DropForgotten()
        {
            DateTimeOffset oldest = time.Now - TimeSpan.FromSeconds(settings.keepRunsFor);
            foreach (WaitingRun run in runs.Where(run => run.Finished < oldest).ToList())
            {
                Settle(run, RunVerdict.Without(run.Ticket.RunId, VerdictKind.Expired, "never_reached_server"));
            }
        }

        private bool IsMine(WaitingRun run) => session.PlayerId == run.Ticket.PlayerId;

        private void Settle(WaitingRun run, RunVerdict verdict)
        {
            // A full outbox can drop a run while its answer is on the way.
            if (runs.Remove(run))
            {
                Save();
                Settled?.Invoke(verdict);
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

                JObject file = Json.Parse(text);
                Json.Number(file, "version", FormatVersion, FormatVersion);
                runs.AddRange(Json.List(file, "runs")
                    .Select(item => WaitingRun.Read(item as JObject ?? new JObject()))
                    .ToList());
            }
            catch (ApiException error)
            {
                StorageError = error;
                TryStore(store.SetAside);
            }
            catch (Exception error) when (IsStorageProblem(error))
            {
                StorageError = error;
            }
        }

        private void Save()
        {
            var file = new JObject
            {
                ["version"] = FormatVersion,
                ["runs"] = new JArray(runs.Select(run => run.Write()))
            };
            if (TryStore(() => store.Write(file.ToString(Formatting.None))))
            {
                StorageError = null;
            }
        }

        private bool TryStore(Action action)
        {
            try
            {
                action();
                return true;
            }
            catch (Exception error) when (IsStorageProblem(error))
            {
                StorageError = error;
                return false;
            }
        }

        private static bool IsStorageProblem(Exception error)
        {
            return error is IOException || error is UnauthorizedAccessException;
        }
    }
}
