using System;
using System.Collections.Generic;
using MoveRush.Motion;
using MoveRush.Motion.Flow;

namespace MoveRush.Tests.Motion
{
    /// <summary>Leads a drawn player through the whole flow at thirty pictures a second.</summary>
    internal sealed class FlowSession
    {
        private const double FrameTime = 1.0 / 30;

        private readonly SyntheticPlayer player;
        private readonly PoseFrame frame = new PoseFrame();
        private int index;

        public FlowSession(SyntheticPlayer player, MotionSettings settings = null)
        {
            this.player = player;
            Flow = new MotionFlow(settings ?? new MotionSettings());
            Flow.StageChanged += Stages.Add;
        }

        public MotionFlow Flow { get; }

        public List<MotionStage> Stages { get; } = new List<MotionStage>();

        public List<MotionGesture> Gestures { get; } = new List<MotionGesture>();

        public double Now => index * FrameTime;

        /// <summary>Called after every picture with its gesture and the time that passed.</summary>
        public Action<MotionGesture, double> Played { get; set; }

        /// <summary>True while the camera delivers nothing at all.</summary>
        public bool IsFrozen { get; set; }

        public FlowSession Until(double end)
        {
            for (; Now < end; index++)
            {
                var gesture = MotionGesture.None;
                if (!IsFrozen)
                {
                    player.Pose(Now, frame);
                    gesture = Flow.Process(frame, Now + 0.02);
                }

                Flow.Advance(Now + 0.02);
                if (gesture != MotionGesture.None)
                {
                    Gestures.Add(gesture);
                }

                Played?.Invoke(gesture, FrameTime);
            }

            return this;
        }

        public FlowSession Until(MotionStage stage, double patience = 10)
        {
            double limit = Now + patience;
            while (Flow.Stage != stage && Now < limit)
            {
                Until(Now + (FrameTime / 2));
            }

            return this;
        }

        /// <summary>Waits until the player is seen reliably and stands still.</summary>
        public FlowSession UntilReady()
        {
            double limit = Now + 2;
            while (!Flow.CanStart && Now < limit)
            {
                Until(Now + (FrameTime / 2));
            }

            return this;
        }

        /// <summary>Camera on, calibration, no practice, countdown, run.</summary>
        public FlowSession Start()
        {
            Flow.SetCamera(CameraStatus.Working);
            Until(MotionStage.Practice);
            Flow.EndPractice();
            UntilReady();
            Flow.StartRun(Now);
            return Until(MotionStage.Running);
        }
    }
}
