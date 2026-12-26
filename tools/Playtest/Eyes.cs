using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Threading;
using MoveRush.Motion;
using MoveRush.Motion.BlazePose;
using MoveRush.Tools.PoseCheck;

namespace MoveRush.Tools.Playtest
{
    /// <summary>
    /// Turns camera pictures into poses on a thread of its own, so that the run never waits for the
    /// networks. Pictures stay in memory until the next one arrives. Nothing is stored.
    /// </summary>
    internal sealed class Eyes : IDisposable
    {
        private readonly NetworkProcess networks;
        private readonly CameraView view;
        private readonly PoseTracker tracker;
        private readonly Action<PoseFrame> found;
        private readonly BlockingCollection<(byte[] Picture, double Time)> waiting =
            new BlockingCollection<(byte[], double)>();

        private readonly Thread thread;

        /// <summary>Starts the networks.</summary>
        /// <param name="command">Python, the script and the folder with the models.</param>
        /// <param name="view">Size and direction of the pictures.</param>
        /// <param name="found">Receives every pose, on the thread of the networks.</param>
        public Eyes(string[] command, CameraView view, Action<PoseFrame> found)
        {
            this.view = view;
            this.found = found;
            networks = new NetworkProcess(command[0], command[1], command[2]);
            tracker = new PoseTracker(view);
            thread = new Thread(Look) { IsBackground = true, Name = "Pose networks" };
            thread.Start();
        }

        /// <summary>Pictures that the networks have finished.</summary>
        public int Seen { get; private set; }

        /// <summary>Milliseconds that the last picture took.</summary>
        public double Milliseconds { get; private set; }

        /// <summary>True while somebody hides the player.</summary>
        public bool IsCovered => tracker.IsCovered;

        /// <summary>What went wrong, or null.</summary>
        public string Problem { get; private set; }

        public void Show(byte[] picture, double time)
        {
            if (picture.Length == view.Width * view.Height * 4 && Problem == null)
            {
                waiting.Add((picture, time));
            }
        }

        public void Dispose()
        {
            waiting.CompleteAdding();
            thread.Join(TimeSpan.FromSeconds(3));
            networks.Dispose();
        }

        private void Look()
        {
            var pose = new PoseFrame();
            try
            {
                foreach ((byte[] picture, double time) in waiting.GetConsumingEnumerable())
                {
                    var watch = Stopwatch.StartNew();
                    networks.Show(view.Width, view.Height, picture);
                    if (Look(time, pose))
                    {
                        found(pose);
                    }

                    Milliseconds = watch.Elapsed.TotalMilliseconds;
                    Seen++;
                }
            }
            catch (Exception problem) when (problem is System.IO.IOException || problem is InvalidOperationException)
            {
                Problem = problem.Message;
            }
        }

        private bool Look(double time, PoseFrame pose)
        {
            if (tracker.IsSearching)
            {
                networks.Find(tracker.Area);
                if (!tracker.TakePlaces(networks.Boxes, networks.Scores, time))
                {
                    return false;
                }
            }

            networks.Locate(tracker.Area);
            return tracker.TakePoints(networks.Points, networks.Presence[0], time, pose);
        }
    }
}
