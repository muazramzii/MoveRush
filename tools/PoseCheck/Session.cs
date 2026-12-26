using System;
using System.Collections.Generic;
using System.Linq;
using MoveRush.Motion;
using MoveRush.Motion.BlazePose;
using MoveRush.Motion.Flow;
using MoveRush.Tests.Motion;

namespace MoveRush.Tools.PoseCheck
{
    /// <summary>
    /// Plays a drawn player through the whole way from picture to gesture. A second flow gets the
    /// drawn joints directly, so the difference between the two is what the networks change.
    /// </summary>
    internal sealed class Session
    {
        public const double FrameTime = 1.0 / 30;

        // The networks take about this long, so the flow sees the pose a little later.
        private const double Delay = 0.02;

        private readonly NetworkProcess networks;
        private readonly SyntheticPlayer player;
        private readonly PoseTracker tracker;
        private readonly PoseFrame drawn = new PoseFrame();
        private readonly PoseFrame found = new PoseFrame();
        private readonly List<float>[] errorsX = Lists();
        private readonly List<float>[] errorsY = Lists();
        private readonly int width;
        private readonly int height;
        private int index;

        public Session(
            NetworkProcess networks,
            SyntheticPlayer player,
            float noise,
            JumpStyle jump = JumpStyle.Hop,
            LaneStyle lanes = LaneStyle.Lean)
        {
            this.networks = networks;
            this.player = player;
            player.Noise = 0f;
            CameraView view = player.View;
            tracker = new PoseTracker(view);
            width = player.CameraOnItsSide ? view.Height : view.Width;
            height = player.CameraOnItsSide ? view.Width : view.Height;
            networks.Tell("camera", width, height, player.CameraOnItsSide ? 1 : 0, view.Mirrored ? 1 : 0, noise);
            Seen = new Track(new MotionFlow(new MotionSettings()));
            Drawn = new Track(new MotionFlow(new MotionSettings()));
            foreach (Track track in new[] { Seen, Drawn })
            {
                track.Flow.Controls.Choose(jump);
                track.Flow.Controls.Choose(lanes);
            }
        }

        /// <summary>Somebody else in the room.</summary>
        public SyntheticPlayer Stranger { get; set; }

        /// <summary>What the game sees through the networks.</summary>
        public Track Seen { get; }

        /// <summary>What it would see with perfect ones.</summary>
        public Track Drawn { get; }

        /// <summary>True when the player covers the other person, false for the opposite.</summary>
        public bool IsStrangerBehind { get; set; }

        /// <summary>Pictures without a pose, because somebody was in the way.</summary>
        public int Covered { get; private set; }

        public int Pictures => index;

        public double Now => index * FrameTime;

        public void Until(double end)
        {
            for (; Now < end; index++)
            {
                Draw();
                if (Look())
                {
                    Seen.Add(found, Now, Delay);
                    Compare();
                }

                Seen.Flow.Advance(Now + Delay);
                if (!player.Hidden(Now))
                {
                    Drawn.Add(drawn, Now, Delay);
                }

                Drawn.Flow.Advance(Now + Delay);
            }
        }

        /// <summary>Error of each point in torso lengths: the constant part and the changing one.</summary>
        public IEnumerable<string> Errors() => Enumerable.Range(0, PoseFrame.PointCount).Select(i =>
            $"{(BodyPoint)i,-14} offset {Math.Max(Math.Abs(errorsX[i].Average()), Math.Abs(errorsY[i].Average())):0.00}"
            + $"  spread {Math.Max(Spread(errorsX[i]), Spread(errorsY[i])):0.000}");

        private static List<float>[] Lists() =>
            Enumerable.Range(0, PoseFrame.PointCount).Select(_ => new List<float>()).ToArray();

        private static double Spread(List<float> values)
        {
            double mean = values.Average();
            return Math.Sqrt(values.Average(value => (value - mean) * (value - mean)));
        }

        private bool Look()
        {
            if (tracker.IsSearching)
            {
                networks.Find(tracker.Area);
                if (!tracker.TakePlaces(networks.Boxes, networks.Scores, Now))
                {
                    Covered += tracker.IsCovered ? 1 : 0;
                    return false;
                }
            }

            networks.Locate(tracker.Area);
            return tracker.TakePoints(networks.Points, networks.Presence[0], Now, found);
        }

        private void Draw()
        {
            // Whoever is painted later covers the others.
            var figures = new List<float>();
            if (Stranger != null && IsStrangerBehind)
            {
                AddStranger(figures);
            }

            player.Pose(Now, drawn);
            if (!player.Hidden(Now))
            {
                Add(figures, player, drawn);
            }

            if (Stranger != null && !IsStrangerBehind)
            {
                AddStranger(figures);
            }

            networks.Tell("draw", figures.ToArray());
        }

        private void AddStranger(List<float> figures)
        {
            var pose = new PoseFrame();
            Stranger.Noise = 0f;
            Stranger.Pose(Now, pose);
            Add(figures, Stranger, pose);
        }

        private void Add(List<float> figures, SyntheticPlayer figure, PoseFrame pose)
        {
            figures.Add(SyntheticPlayer.Torso * figure.Scale * height);
            for (int i = 0; i < PoseFrame.PointCount; i++)
            {
                PosePoint point = pose[(BodyPoint)i];
                figures.Add((width / 2f) - (point.X * height));
                figures.Add((0.5f - point.Y) * height);
            }
        }

        private void Compare()
        {
            float torso = SyntheticPlayer.Torso * player.Scale;
            for (int i = 0; i < PoseFrame.PointCount; i++)
            {
                errorsX[i].Add((found[(BodyPoint)i].X - drawn[(BodyPoint)i].X) / torso);
                errorsY[i].Add((found[(BodyPoint)i].Y - drawn[(BodyPoint)i].Y) / torso);
            }
        }

        /// <summary>One flow with everything that it reported.</summary>
        internal sealed class Track
        {
            public Track(MotionFlow flow)
            {
                Flow = flow;
                flow.SetCamera(CameraStatus.Working);
                flow.StageChanged += Stages.Add;
            }

            public MotionFlow Flow { get; }

            public List<MotionStage> Stages { get; } = new List<MotionStage>();

            public List<(MotionGesture Gesture, double Time)> Gestures { get; } =
                new List<(MotionGesture, double)>();

            /// <summary>Pace after every picture of the run.</summary>
            public List<float> Paces { get; } = new List<float>();

            public void Add(PoseFrame frame, double now, double delay)
            {
                MotionGesture gesture = Flow.Process(frame, now + delay);
                if (gesture != MotionGesture.None)
                {
                    Gestures.Add((gesture, now));
                    Flow.RunnerLane += gesture == MotionGesture.Right ? 1 : gesture == MotionGesture.Left ? -1 : 0;
                }

                if (Flow.Stage == MotionStage.Running)
                {
                    Paces.Add(Flow.Pace);
                }
            }
        }
    }
}
