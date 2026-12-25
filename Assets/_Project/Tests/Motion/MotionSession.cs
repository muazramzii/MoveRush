using System;
using System.Collections.Generic;
using System.Linq;
using MoveRush.Motion;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    /// <summary>Calibrates a drawn player, lets them play and writes down what was recognised.</summary>
    internal sealed class MotionSession
    {
        /// <summary>Movements in tests start at zero. The calibration happens before that.</summary>
        private const double Start = -4.0;

        private readonly SyntheticPlayer player;
        private readonly double frameTime;
        private readonly PoseFrame frame = new PoseFrame();
        private int index;

        public MotionSession(
            SyntheticPlayer player, double framesPerSecond = 30, MotionSettings settings = null)
        {
            this.player = player;
            frameTime = 1.0 / framesPerSecond;
            settings ??= new MotionSettings();

            var calibrator = new Calibrator(settings);
            while (!calibrator.IsComplete && Now < -1.0)
            {
                player.Pose(Now, frame);
                calibrator.Add(frame);
                index++;
            }

            Assert.That(calibrator.IsComplete, Is.True, $"calibration: {calibrator.Issue}");
            Interpreter = new MotionInterpreter(settings, calibrator.Baseline);
        }

        public MotionInterpreter Interpreter { get; }

        public List<(MotionGesture Gesture, double Time)> Seen { get; } =
            new List<(MotionGesture, double)>();

        public List<(double Time, float Pace)> Paces { get; } = new List<(double, float)>();

        public IEnumerable<MotionGesture> Gestures => Seen.Select(item => item.Gesture);

        /// <summary>Camera pictures that never arrive.</summary>
        public Func<int, bool> Dropped { get; set; } = _ => false;

        private double Now => Start + (index * frameTime);

        public MotionSession Until(double end)
        {
            for (; Now < end; index++)
            {
                double now = Now;
                if (Dropped(index))
                {
                    Interpreter.Advance(now);
                    continue;
                }

                player.Pose(now, frame);
                MotionGesture gesture = Interpreter.Process(frame, now + 0.02);
                if (gesture != MotionGesture.None)
                {
                    Seen.Add((gesture, now));
                }

                Paces.Add((now, Interpreter.Pace));
            }

            return this;
        }
    }
}
