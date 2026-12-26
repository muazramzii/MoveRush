using System;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using MoveRush.Motion;
using MoveRush.Motion.Flow;
using MoveRush.Simulation.CoinSprint;

namespace MoveRush.Tools.Playtest
{
    /// <summary>
    /// One game: the real run, steered by the real recognition or by keys. It stands where the scene
    /// in Unity will stand later. Pictures and commands arrive on other threads.
    /// </summary>
    internal sealed class Game : IDisposable
    {
        private const double KeyCountdown = 3;

        // Time to take the hands from the keyboard or to stand still again.
        private const double WaitWhenReady = 2;

        private readonly object gate = new object();
        private readonly Stopwatch clock = Stopwatch.StartNew();
        private readonly string[] networks;
        private readonly MotionFlow flow = new MotionFlow(new MotionSettings());
        private readonly int[] gestures = new int[5];
        private readonly float[] points = new float[PoseFrame.PointCount * 3];
        private CoinSprintSession session;
        private Eyes eyes;
        private bool isPausedByKey;
        private bool isDownHeld;
        private double lastPose = double.NegativeInfinity;
        private double readySince = double.NaN;
        private double keyStart;
        private double last;
        private int poses;

        /// <summary>Prepares a game.</summary>
        /// <param name="networks">Python, the script and the folder with the models, or nothing.</param>
        public Game(string[] networks)
        {
            this.networks = networks;
        }

        /// <summary>The course of the current run, for drawing it.</summary>
        public object Course { get; private set; }

        private double Now => clock.Elapsed.TotalSeconds;

        private bool HasRun => session != null && !session.Run.IsFinished;

        /// <summary>Takes a camera picture: red, green, blue and an unused byte for each pixel.</summary>
        public void Show(byte[] picture) => eyes?.Show(picture, Now);

        /// <summary>Takes a command of the page.</summary>
        public void Tell(string[] words)
        {
            Eyes before = eyes;
            lock (gate)
            {
                switch (words[0])
                {
                    case "camera" when words.Length == 4 && networks.Length == 3:
                        StartCamera(Number(words[1]), Number(words[2]), words[3] == "mirrored");
                        break;
                    case "keyboard":
                        Leave();
                        StartRun();
                        keyStart = Now + KeyCountdown;
                        break;
                    case "press" when words.Length == 2 && Enum.TryParse(words[1], out RunCommand command):
                        if (eyes == null && (command == RunCommand.Slide || command == RunCommand.SlideEnd))
                        {
                            isDownHeld = command == RunCommand.Slide;
                        }
                        else if (eyes == null && command <= RunCommand.Jump)
                        {
                            session?.Press(command);
                        }

                        break;
                    case "jump" when words.Length == 2 && Enum.TryParse(words[1], out JumpStyle jump):
                        flow.Controls.Choose(jump);
                        break;
                    case "lanes" when words.Length == 2 && Enum.TryParse(words[1], out LaneStyle lanes):
                        flow.Controls.Choose(lanes);
                        break;
                    case "skip":
                        flow.EndPractice();
                        break;
                    case "measure":
                        flow.Recalibrate();
                        break;
                    case "again":
                        session = null;
                        break;
                    case "pause":
                        SetPaused(true);
                        break;
                    case "resume":
                        SetPaused(false);
                        break;
                    case "leave":
                        Leave();
                        break;
                }
            }

            // Not inside the lock, because the networks may just be waiting for it with a pose. Ending
            // them takes seconds, and the next command should not wait for that.
            if (before != null && before != eyes)
            {
                Task.Run(before.Dispose);
            }
        }

        /// <summary>Moves the game on.</summary>
        /// <returns>Everything that the page draws.</returns>
        public object Advance()
        {
            lock (gate)
            {
                double now = Now;
                if (eyes != null)
                {
                    AdvanceBody(now);
                }
                else if (HasRun)
                {
                    session.SetPaused(isPausedByKey || now < keyStart);
                    session.SetMarching(!session.IsPaused);
                    session.SetDucking(isDownHeld);
                }

                session?.Advance(now - last);
                last = now;
                if (session != null && session.Run.IsFinished)
                {
                    flow.EndRun();
                }

                return new { now, body = eyes == null ? null : Body(now), run = Run(now), camera = networks.Length == 3 };
            }
        }

        public void Dispose() => eyes?.Dispose();

        private static int Number(string word) => int.Parse(word, CultureInfo.InvariantCulture);

        private void StartCamera(int width, int height, bool mirrored)
        {
            Leave();
            if (width < 64 || height < 64 || width > 1920 || height > 1920)
            {
                return;
            }

            Eyes started = null;
            started = new Eyes(networks, new CameraView(width, height, 0, mirrored), pose => Look(started, pose));
            eyes = started;
            flow.SetCamera(CameraStatus.Working, $"{width}x{height} {mirrored} {Now}");
        }

        private void Leave()
        {
            eyes = null;
            session = null;
            isPausedByKey = false;
            isDownHeld = false;
            readySince = double.NaN;
            Array.Clear(gestures, 0, gestures.Length);
            flow.EndRun();
            flow.SetCamera(CameraStatus.Missing);
        }

        private void StartRun()
        {
            session = new CoinSprintSession((uint)Guid.NewGuid().GetHashCode());
            Array.Clear(gestures, 0, gestures.Length);
            Course = new
            {
                rows = session.Course.Rows.Select(row => new { mm = row.DistanceMm, hazards = row.Hazards.Select(h => (int)h) }),
                coins = session.Course.Coins.Select(coin => new { mm = coin.DistanceMm, lane = coin.Lane, air = coin.Airborne })
            };
        }

        private void SetPaused(bool pause)
        {
            isPausedByKey = pause;
            if (eyes == null)
            {
                // Keys need a moment as well before the run goes on.
                keyStart = pause ? keyStart : Math.Max(keyStart, Now + KeyCountdown);
            }
            else if (pause)
            {
                flow.Pause();
            }
            else
            {
                flow.Resume();
            }
        }

        private void AdvanceBody(double now)
        {
            flow.Advance(now);
            readySince = flow.CanStart && session == null ? double.IsNaN(readySince) ? now : readySince : double.NaN;
            if (now - readySince >= WaitWhenReady && flow.StartRun(now))
            {
                StartRun();
            }

            if (HasRun)
            {
                session.SetPaused(flow.Stage != MotionStage.Running);
                session.SetMarching(flow.IsMarching);
                session.SetDucking(flow.IsCrouching);
            }
        }

        // Runs on the thread of the networks.
        private void Look(Eyes from, PoseFrame pose)
        {
            lock (gate)
            {
                if (from != eyes)
                {
                    return;
                }

                flow.RunnerLane = HasRun ? session.Run.TargetLane - CoinSprintRules.StartLane : 0;
                MotionGesture gesture = flow.Process(pose, Now);
                if (gesture != MotionGesture.None && HasRun)
                {
                    gestures[(int)gesture]++;
                    session.SetPaused(false);
                    if (gesture == MotionGesture.Crouch)
                    {
                        session.SetDucking(true);
                    }
                    else
                    {
                        session.Press(gesture switch
                        {
                            MotionGesture.Left => RunCommand.Left,
                            MotionGesture.Right => RunCommand.Right,
                            _ => RunCommand.Jump
                        });
                    }
                }

                lastPose = pose.Time;
                poses++;
                for (int i = 0; i < PoseFrame.PointCount; i++)
                {
                    PosePoint point = pose[(BodyPoint)i];
                    points[i * 3] = point.X;
                    points[(i * 3) + 1] = point.Y;
                    points[(i * 3) + 2] = point.Confidence;
                }
            }
        }

        private object Body(double now) => new
        {
            stage = flow.Stage.ToString(),
            issue = flow.Search.Issue.ToString(),
            progress = flow.Search.Progress,
            practised = (int)flow.Practised,
            countdown = flow.Countdown,
            marching = flow.IsMarching,
            pace = flow.Pace,
            side = flow.Side,
            covered = eyes.IsCovered,
            points = now - lastPose < 0.3 ? points.ToArray() : null,
            gestures = gestures.ToArray(),
            poses,
            milliseconds = Math.Round(eyes.Milliseconds, 1),
            problem = eyes.Problem
        };

        private object Run(double now)
        {
            if (session == null)
            {
                return null;
            }

            CoinSprintRun run = session.Run;
            bool isMoving = !session.IsPaused && run.IsPaceActive && !run.IsFinished;
            float speed = CoinSprintRules.SpeedAt(run.DistanceMm);
            return new
            {
                mm = run.DistanceMm + (isMoving ? speed * session.TickProgress : 0f),
                moving = isMoving,
                lane = run.TargetLane,
                air = run.IsAirborne,
                slide = run.IsSliding,
                coins = run.Coins,
                cleared = run.Cleared,
                crashed = run.IsCrashed,
                left = session.SecondsLeft,
                paused = isPausedByKey,
                countdown = eyes == null && !isPausedByKey ? Math.Max(keyStart - now, 0) : 0,
                done = run.IsFinished
            };
        }
    }
}
