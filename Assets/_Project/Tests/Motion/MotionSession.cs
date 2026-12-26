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
        private const double CalibrationTime = 3.0;

        private readonly SyntheticPlayer player;
        private readonly double frameTime;
        private readonly PoseFrame frame = new PoseFrame();
        private int index;

        public MotionSession(
            SyntheticPlayer player, double framesPerSecond = 30, MotionSettings settings = null)
        {
            this.player = player;
            frameTime = 1.0 / framesPerSecond;
            index = (int)(CalibrationTime * framesPerSecond);
            settings ??= new MotionSettings();
            Interpreter = new MotionInterpreter(settings, Calibrate(player, framesPerSecond, settings));
        }

        public MotionSession(SyntheticPlayer player, BodyBaseline baseline)
        {
            this.player = player;
            frameTime = 1.0 / 30;
            index = (int)(CalibrationTime * 30);
            Interpreter = new MotionInterpreter(new MotionSettings(), baseline);
        }

        public MotionInterpreter Interpreter { get; }

        public List<(MotionGesture Gesture, double Time)> Seen { get; } =
            new List<(MotionGesture, double)>();

        public List<(double Time, float Pace)> Paces { get; } = new List<(double, float)>();

        public IEnumerable<MotionGesture> Gestures => Seen.Select(item => item.Gesture);

        /// <summary>Camera pictures that never arrive.</summary>
        public Func<int, bool> Dropped { get; set; } = _ => false;

        private double Now => Start + (index * frameTime);

        /// <summary>Lets the player stand still in front of the camera before time zero.</summary>
        public static BodyBaseline Calibrate(
            SyntheticPlayer player, double framesPerSecond = 30, MotionSettings settings = null)
        {
            var calibrator = new Calibrator(settings ?? new MotionSettings());
            var frame = new PoseFrame();
            for (int i = 0; i < CalibrationTime * framesPerSecond && !calibrator.IsComplete; i++)
            {
                player.Pose(Start + (i / framesPerSecond), frame);
                calibrator.Add(frame);
            }

            Assert.That(calibrator.IsComplete, Is.True, $"calibration: {calibrator.Issue}");
            return calibrator.Baseline;
        }

        /// <summary>
        /// Lets the player walk towards the camera or away from it between one and four seconds.
        /// </summary>
        /// <param name="size">Size of the body in the picture, compared with the calibration.</param>
        public MotionSession Resize(float size)
        {
            for (int i = 0; i <= 30; i++)
            {
                player.Scale = 1f + ((size - 1f) * i / 30f);
                Until(1 + (i * 0.1));
            }

            return this;
        }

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
