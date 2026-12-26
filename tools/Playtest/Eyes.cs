using System;
using System.Diagnostics;
using System.Threading;
using MoveRush.Motion;
using MoveRush.Motion.BlazePose;
using MoveRush.Tools.PoseCheck;

namespace MoveRush.Tools.Playtest
{
    /// <summary>
    /// Turns camera pictures into poses on a thread of its own, so that the run never waits for the
    /// networks. The networks always get the newest picture. On a slow computer the others are left out,
    /// because a queue would only make every movement late. Nothing is stored.
    /// </summary>
    internal sealed class Eyes : IDisposable
    {
        private readonly NetworkProcess networks;
        private readonly CameraView view;
        private readonly PoseTracker tracker;
        private readonly Action<PoseFrame> found;
        private readonly object gate = new object();
        private readonly Thread thread;
        private byte[] newest;
        private double newestTime;
        private bool isClosing;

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
                lock (gate)
                {
                    newest = picture;
                    newestTime = time;
                    Monitor.Pulse(gate);
                }
            }
        }

        public void Dispose()
        {
            lock (gate)
            {
                isClosing = true;
                Monitor.Pulse(gate);
            }

            thread.Join(TimeSpan.FromSeconds(3));
            networks.Dispose();
        }

        private void Look()
        {
            var pose = new PoseFrame();
            try
            {
                while (Wait(out byte[] picture, out double time))
                {
                    var watch = Stopwatch.StartNew();
                    networks.Show(view.Width, view.Height, picture);
                    if (Look(time, pose))
                    {
                        found(pose);
                    }

                    Milliseconds = watch.Elapsed.TotalMilliseconds;
                }
            }
            catch (Exception problem) when (problem is System.IO.IOException || problem is InvalidOperationException)
            {
                Problem = problem.Message;
            }
        }

        private bool Wait(out byte[] picture, out double time)
        {
            lock (gate)
            {
                while (newest == null && !isClosing)
                {
                    Monitor.Wait(gate);
                }

                picture = newest;
                time = newestTime;
                newest = null;
                return !isClosing;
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
