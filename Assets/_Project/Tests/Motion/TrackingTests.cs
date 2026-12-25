using System.Linq;
using MoveRush.Motion;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    public class TrackingTests
    {
        [Test]
        public void ShortGapIsNoLoss()
        {
            var player = new SyntheticPlayer { Hidden = time => time > 2 && time < 2.3 };
            player.March(0, 5, 120, 0.3f, 0.05f);
            MotionSession session = new MotionSession(player).Until(5);
            Assert.That(session.Gestures, Is.Empty);
            Assert.That(session.Paces.Where(item => item.Time > 1).Min(item => item.Pace), Is.GreaterThan(0f));
        }

        [Test]
        public void LongGapStopsEverythingAndNeedsTheNeutralStance()
        {
            var player = new SyntheticPlayer
            {
                Hidden = time => time > 2 && time < 4,
                // Comes back leaning, which must not be taken for a request.
                Lean = SyntheticPlayer.Pulse(3, 2, 0.5f)
            };
            player.March(0, 2.5, 120, 0.3f, 0.05f);
            MotionSession session = new MotionSession(player).Until(2.7);
            Assert.That(session.Interpreter.Tracking, Is.EqualTo(TrackingState.Lost));
            Assert.That(session.Interpreter.IsReady, Is.False);
            Assert.That(session.Interpreter.Pace, Is.Zero);

            session.Until(5.1);
            Assert.That(session.Interpreter.Tracking, Is.EqualTo(TrackingState.Good));
            Assert.That(session.Interpreter.IsReady, Is.False);

            session.Until(6.5);
            Assert.That(session.Interpreter.IsReady, Is.True);
            Assert.That(session.Gestures, Is.Empty);
        }

        [TestCase(-0.4f)]
        [TestCase(0.4f)]
        public void ComingBackNearbyMakesThatSpotTheMiddle(float spot)
        {
            var player = new SyntheticPlayer
            {
                Hidden = time => time > 2 && time < 4,
                Walk = time => time < 3 ? 0f : spot,
                Lean = time => SyntheticPlayer.Pulse(6, 0.3, -0.6f)(time)
                    + SyntheticPlayer.Pulse(8, 0.3, 0.6f)(time)
            };
            MotionSession session = new MotionSession(player).Until(5.2);
            Assert.That(session.Interpreter.IsReady, Is.True);
            Assert.That(
                session.Until(10).Gestures,
                Is.EqualTo(new[] { MotionGesture.Left, MotionGesture.Right }));
            Assert.That(session.Interpreter.NeedsCalibration, Is.False);
        }

        [Test]
        public void ComingBackFarAwayAsksForACalibration()
        {
            var player = new SyntheticPlayer
            {
                Hidden = time => time > 2 && time < 4,
                Walk = time => time < 3 ? 0f : 0.9f
            };
            MotionSession session = new MotionSession(player).Until(10);
            Assert.That(session.Interpreter.IsReady, Is.False);
            Assert.That(session.Interpreter.NeedsCalibration, Is.True);
        }

        [Test]
        public void WalkingPastIsNoStance()
        {
            var player = new SyntheticPlayer
            {
                Hidden = time => time > -1 && time < 1,
                Walk = time => time < 1 ? 0f : (float)((time - 1.5) * 0.8)
            };
            MotionSession session = new MotionSession(player).Until(2.2);
            Assert.That(session.Interpreter.IsReady, Is.False);
        }

        [Test]
        public void DeadCameraIsNoticedWithoutPoses()
        {
            var session = new MotionSession(new SyntheticPlayer());
            session.Until(1);
            Assert.That(session.Interpreter.IsReady, Is.True);
            session.Dropped = _ => true;
            session.Until(1.6);
            Assert.That(session.Interpreter.Tracking, Is.EqualTo(TrackingState.Lost));
        }

        [Test]
        public void WithoutLegsOnlyLanesWork()
        {
            var player = new SyntheticPlayer
            {
                LegsHidden = time => time > 0.5,
                Lean = SyntheticPlayer.Pulse(1, 0.3, 0.6f),
                Squat = SyntheticPlayer.Pulse(3, 1, 0.6f)
            };
            MotionSession session = new MotionSession(player).Until(6);
            Assert.That(session.Gestures, Is.EqualTo(new[] { MotionGesture.Right }));
            Assert.That(session.Interpreter.Tracking, Is.EqualTo(TrackingState.Limited));
        }

        [Test]
        public void MissingPicturesDoNotChangeTheResult()
        {
            var player = new SyntheticPlayer
            {
                Lean = SyntheticPlayer.Pulse(1, 0.4, -0.6f),
                Hop = SyntheticPlayer.Jump(3, 0.5f),
                Squat = SyntheticPlayer.Pulse(5, 0.5, 0.6f)
            };
            var session = new MotionSession(player) { Dropped = index => index % 3 == 1 };
            Assert.That(
                session.Until(7).Gestures,
                Is.EqualTo(new[] { MotionGesture.Left, MotionGesture.Jump, MotionGesture.Crouch }));
        }

        [Test]
        public void OldAndRepeatedPosesAreIgnored()
        {
            var player = new SyntheticPlayer { Lean = SyntheticPlayer.Pulse(1, 5, 0.7f) };
            MotionInterpreter interpreter = new MotionSession(player).Until(0.9).Interpreter;
            var frame = new PoseFrame();
            for (double time = 1.5; time < 2; time += 0.03)
            {
                player.Pose(time, frame);
                Assert.That(interpreter.Process(frame, time + 0.4), Is.EqualTo(MotionGesture.None));
            }

            player.Pose(0.5, frame);
            Assert.That(interpreter.Process(frame, 0.5), Is.EqualTo(MotionGesture.None));
        }

        [Test]
        public void MovementsBeforeRearmingAreForgotten()
        {
            var player = new SyntheticPlayer { Lean = SyntheticPlayer.Pulse(1, 0.5, 0.7f) };
            MotionSession session = new MotionSession(player).Until(0.9);
            session.Interpreter.Rearm();
            Assert.That(session.Until(4).Gestures, Is.Empty);
            Assert.That(session.Interpreter.IsReady, Is.True);
        }
    }
}
