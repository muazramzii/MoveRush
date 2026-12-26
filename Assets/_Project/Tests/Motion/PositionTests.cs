using System;
using System.Linq;
using MoveRush.Motion;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    /// <summary>Lanes chosen by the place where the player stands.</summary>
    public sealed class PositionTests
    {
        private const double LaneChange = 0.16;

        [Test]
        public void RunnerGoesWhereThePlayerGoes(
            [Values(15, 30, 60)] int framesPerSecond, [Values(0.25, 0.5, 1.2)] double step)
        {
            var player = new SyntheticPlayer
            {
                Walk = Path(step, (1, -1f), (4, 0f), (7, 1f), (10, -1f), (13, 0f))
            };
            var runner = new Runner(player, framesPerSecond);

            Assert.That(runner.LaneAt(3), Is.EqualTo(-1));
            Assert.That(runner.LaneAt(6), Is.EqualTo(0));
            Assert.That(runner.LaneAt(9), Is.EqualTo(1));
            Assert.That(runner.LaneAt(12), Is.EqualTo(-1), "from one side to the other");
            Assert.That(runner.LaneAt(15), Is.EqualTo(0));
            Assert.That(runner.Changes, Is.EqualTo(6), "no lane is changed twice");
        }

        [Test]
        public void RunnerFollowsWhileThePlayerMarches([Values(100, 130, 160)] int stepsPerMinute)
        {
            var player = new SyntheticPlayer { Walk = Path(0.5, (3, 1f), (6, 0f), (9, -1f)) };
            player.March(1, 20, stepsPerMinute, 0.4f, 0.08f);
            player.Lean = time => time < 1 ? 0f : 0.1f * (float)Math.Sin(time * Math.PI * stepsPerMinute / 60);
            var runner = new Runner(player);
            Assert.That(runner.LaneAt(5), Is.EqualTo(1));
            Assert.That(runner.LaneAt(8), Is.EqualTo(0));
            Assert.That(runner.LaneAt(12), Is.EqualTo(-1));
            Assert.That(runner.Changes, Is.EqualTo(3));
        }

        [Test]
        public void PoorPosesMoveTheRunnerOnlyWithThePlayer([Range(1, 5)] int seed)
        {
            // Errors of 8% of the upper body.
            var player = new SyntheticPlayer(seed) { Noise = 0.02f, Walk = Path(0.5, (20, 1f), (40, -1f)) };
            player.March(1, 100, 130, 0.4f, 0.05f);
            var runner = new Runner(player);
            Assert.That(runner.Until(19).Changes, Is.Zero);
            Assert.That(runner.LaneAt(39), Is.EqualTo(1));
            Assert.That(runner.Until(60).Changes, Is.EqualTo(3));
            Assert.That(runner.Lane, Is.EqualTo(-1));
        }

        [Test]
        public void RunnerCrossesTwoLanesAtOnce()
        {
            var runner = new Runner(new SyntheticPlayer { Walk = Path(0.25, (1, -1f), (4, 1f)) });
            Assert.That(runner.LaneAt(3.9), Is.EqualTo(-1));
            Assert.That(runner.LaneAt(4.55), Is.EqualTo(1));
        }

        [Test]
        public void SwayingOnABorderChangesAtMostOneLane(
            [Values(-1f, 1f)] float side, [Values(0.4f, 0.5f, 0.6f)] float place)
        {
            var player = new SyntheticPlayer
            {
                Walk = time => time < 1 ? 0f : side * (place + (0.09f * (float)Math.Sin(time * 5)))
            };
            Assert.That(new Runner(player).Until(20).Changes, Is.LessThanOrEqualTo(1));
        }

        [Test]
        public void SlowSinkingInALaneIsNoCrouch()
        {
            var player = new SyntheticPlayer
            {
                Walk = Path(0.4, (1, 1f)),
                Hop = time => (-0.45f * (float)Math.Min(1, Math.Max(0, (time - 2) / 20)), 0f),
                Squat = SyntheticPlayer.Pulse(26, 0.4, 0.6f)
            };
            var runner = new Runner(player).Until(25);
            Assert.That(runner.Gestures, Is.EqualTo(new[] { MotionGesture.Right }));
            Assert.That(runner.Until(28).Gestures.Last(), Is.EqualTo(MotionGesture.Crouch));
        }

        [Test]
        public void EveryPresetHasEvenLanes([Values] MotionSensitivity sensitivity)
        {
            MotionSettings settings = MotionSettings.For(sensitivity);
            Assert.That(settings.zoneEnter + settings.zoneExit, Is.EqualTo(settings.zoneWidth).Within(0.001f));
        }

        [Test]
        public void LeaningOnTheSpotChangesNothing([Values(-0.7f, 0.7f)] float amount)
        {
            var player = new SyntheticPlayer { Lean = SyntheticPlayer.Pulse(1, 1, amount) };
            Assert.That(new Runner(player).Until(4).Changes, Is.Zero);
        }

        [Test]
        public void RunnerWhoDoesNotFollowIsAskedAgain()
        {
            var player = new SyntheticPlayer { Walk = Path(0.4, (1, 1f)) };
            var runner = new Runner(player) { Ignores = time => time < 3 };
            Assert.That(runner.LaneAt(2.9), Is.Zero);
            Assert.That(runner.LaneAt(3.3), Is.EqualTo(1));
        }

        [Test]
        public void JumpsAndCrouchesWorkInEveryLane([Values(-1f, 0f, 1f)] float lane)
        {
            var player = new SyntheticPlayer
            {
                Walk = Path(0.4, (1, lane)),
                Hop = SyntheticPlayer.Jump(3, 0.4f),
                Squat = SyntheticPlayer.Pulse(5, 0.4, 0.6f)
            };
            var runner = new Runner(player).Until(8);
            Assert.That(
                runner.Gestures.Where(gesture => gesture == MotionGesture.Jump || gesture == MotionGesture.Crouch),
                Is.EqualTo(new[] { MotionGesture.Jump, MotionGesture.Crouch }));
            Assert.That(runner.Lane, Is.EqualTo((int)lane));
            Assert.That(runner.Changes, Is.EqualTo(Math.Abs((int)lane)));
        }

        [Test]
        public void MiddleDoesNotFollowAPlayerWhoStaysBesideIt()
        {
            var player = new SyntheticPlayer { Walk = Path(0.4, (1, 1f), (60, 0f)) };
            var runner = new Runner(player);
            Assert.That(runner.LaneAt(59), Is.EqualTo(1));
            Assert.That(runner.LaneAt(62), Is.EqualTo(0));
            Assert.That(runner.Changes, Is.EqualTo(2));
        }

        /// <summary>Goes to each place at its time. One step takes the given seconds per lane.</summary>
        internal static Func<double, float> Path(double step, params (double Time, float Place)[] stops) =>
            time =>
            {
                float from = 0f;
                float place = 0f;
                foreach ((double start, float to) in stops)
                {
                    float share = (float)Math.Min(1, Math.Max(0, (time - start) / (step * Math.Max(1, Math.Abs(to - from)))));
                    place += (to - from) * share * share * (3 - (2 * share));
                    from = to;
                }

                return place;
            };

        /// <summary>A runner who needs a moment for each lane, like in Coin Sprint.</summary>
        private sealed class Runner
        {
            private readonly MotionSession session;
            private readonly double picture;
            private double now;
            private double changed = double.NegativeInfinity;
            private int seen;

            public Runner(SyntheticPlayer player, int framesPerSecond = 30)
            {
                session = new MotionSession(player, framesPerSecond);
                session.Interpreter.Lanes = LaneStyle.Position;
                picture = 1.0 / framesPerSecond;
                now = -1;
            }

            public Func<double, bool> Ignores { get; set; } = _ => false;

            public int Lane { get; private set; }

            public int Changes { get; private set; }

            public MotionGesture[] Gestures => session.Gestures.ToArray();

            public int LaneAt(double time) => Until(time).Lane;

            public Runner Until(double end)
            {
                for (; now < end; now += picture)
                {
                    session.Interpreter.RunnerLane = Lane;
                    session.Until(now);
                    for (; seen < session.Seen.Count; seen++)
                    {
                        Take(session.Seen[seen].Gesture);
                    }
                }

                return this;
            }

            private void Take(MotionGesture gesture)
            {
                int direction = gesture == MotionGesture.Right ? 1 : gesture == MotionGesture.Left ? -1 : 0;
                int next = Math.Max(-1, Math.Min(1, Lane + direction));
                if (next != Lane && now - changed >= LaneChange && !Ignores(now))
                {
                    Lane = next;
                    changed = now;
                    Changes++;
                }
            }
        }
    }
}
