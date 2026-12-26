using System;
using System.Linq;
using MoveRush.Motion;
using MoveRush.Motion.Detection;
using NUnit.Framework;
using static MoveRush.Motion.MotionGesture;

namespace MoveRush.Tests.Motion
{
    /// <summary>Raising both hands instead of jumping.</summary>
    public class RaisedHandsTests
    {
        private static readonly double[] FrameRates = { 15, 24, 30, 60 };

        [Test]
        public void RaisingBothHandsIsOneJump(
            [ValueSource(nameof(FrameRates))] double rate,
            [Values(0f, 1f)] float aside,
            [Values(0.65f, 1f)] float reach,
            [Values(0.05, 3.0)] double hold)
        {
            var player = new SyntheticPlayer { Arms = Both(1, hold, reach), ArmsAside = aside };
            MotionSession session = Play(player, 6, rate);
            Assert.That(session.Gestures, Is.EqualTo(new[] { Jump }));
            Assert.That(session.Seen[0].Time, Is.InRange(1.1, 1.3 + (2 / rate)));
        }

        [Test]
        public void EveryRaiseCounts()
        {
            Func<double, (float, float)>[] raises = Enumerable.Range(0, 10)
                .Select(i => Both(1 + (i * 1.2), 0.1, 0.7f)).ToArray();
            var player = new SyntheticPlayer
            {
                Arms = time => (raises.Sum(raise => raise(time).Item1), raises.Sum(raise => raise(time).Item2))
            };
            Assert.That(Play(player, 14).Gestures, Is.EqualTo(Enumerable.Repeat(Jump, 10)));
        }

        [Test]
        public void HandsOnlyAtTheShouldersAreNoJump()
        {
            var player = new SyntheticPlayer { Arms = Both(1, 1, 0.52f) };
            Assert.That(Play(player, 4).Gestures, Is.Empty);
        }

        [Test]
        public void OneHandIsNoJump([Values] bool left)
        {
            Func<double, (float Left, float Right)> both = Both(1, 1, 1f);
            var player = new SyntheticPlayer
            {
                Arms = time => left ? (both(time).Left, 0f) : (0f, both(time).Right)
            };
            Assert.That(Play(player, 4).Gestures, Is.Empty);
        }

        [Test]
        public void ArmsThatSwingWhileJoggingAreNoJump([ValueSource(nameof(FrameRates))] double rate)
        {
            // Bent arms that take turns: one fist reaches the chin while the other one is at the belt.
            var player = new SyntheticPlayer
            {
                ArmsAside = 0f,
                Arms = time =>
                {
                    float swing = 0.2f * (float)Math.Sin(time * 8);
                    return (0.38f + swing, 0.38f - swing);
                }
            };
            player.March(0, 60, 150, 0.35f, 0.08f);
            Assert.That(Play(player, 60, rate).Gestures, Is.Empty);
        }

        [Test]
        public void OneWrongPoseChangesNothing([ValueSource(nameof(FrameRates))] double rate, [Values] bool up)
        {
            // Without that rule, hands that stay up would jump a second time.
            Func<double, (float, float)> held = Both(1, 3, 1f);
            var player = new SyntheticPlayer
            {
                Arms = time => Math.Abs(time - 2) < 0.5 / rate ? (up ? 0f : 1f, up ? 0f : 1f)
                    : up ? held(time) : (0f, 0f)
            };
            Assert.That(Play(player, 6, rate).Seen.Count, Is.EqualTo(up ? 1 : 0));
        }

        [Test]
        public void HandsThatLeaveThePictureJumpOnce()
        {
            var player = new SyntheticPlayer
            {
                Arms = Both(1, 1, 1f),
                HandsHidden = time => time > 1.25 && time < 2.1
            };
            Assert.That(Play(player, 4).Gestures, Is.EqualTo(new[] { Jump }));
        }

        [Test]
        public void HandsThatComeBackFromAboveThePictureAreNoLateJump(
            [ValueSource(nameof(FrameRates))] double rate,
            [Values(0.18, 0.25, 0.35)] double ramp,
            [Values(0.4, 1.5)] double hold)
        {
            // Straight up, with a picture that ends at the top of the head.
            Func<double, float> raise = SyntheticPlayer.Pulse(1, hold, 1f, ramp);
            var player = new SyntheticPlayer
            {
                Arms = time => (raise(time), raise(time)),
                HandsHidden = time => raise(time) > 0.65f
            };
            Assert.That(Play(player, 5, rate).Seen.Select(item => item.Time), Has.All.LessThan(1.5));
        }

        [Test]
        public void HandsThatCannotBeSeenAreNoJump()
        {
            var player = new SyntheticPlayer { Arms = Both(1, 1, 1f), HandsHidden = _ => true };
            Assert.That(Play(player, 4).Gestures, Is.Empty);
        }

        [Test]
        public void HandsAlreadyUpHaveToComeDownFirst()
        {
            var player = new SyntheticPlayer
            {
                Arms = time => time < 2 ? (0.8f, 0.8f) : Both(4, 0.2, 0.8f)(time)
            };
            MotionSession session = Play(player, 1.5);
            Assert.That(session.Interpreter.IsReady, Is.True);
            Assert.That(session.Until(3.9).Gestures, Is.Empty);
            Assert.That(session.Until(6).Gestures, Is.EqualTo(new[] { Jump }));
        }

        [Test]
        public void HandsRaisedOutsideThePictureDoNothing()
        {
            var player = new SyntheticPlayer
            {
                Hidden = time => time > 1 && time < 3,
                Arms = Both(2, 3, 0.8f)
            };
            MotionSession session = Play(player, 4.5);
            Assert.That(session.Interpreter.IsReady, Is.True);
            Assert.That(session.Until(7).Gestures, Is.Empty);
        }

        [Test]
        public void OnlyTheChosenWayCounts([Values] JumpStyle chosen)
        {
            var player = new SyntheticPlayer
            {
                Hop = SyntheticPlayer.Jump(1, 0.5f),
                Arms = Both(4, 0.2, 0.8f)
            };
            MotionSession session = Play(player, 6, style: chosen);
            Assert.That(session.Gestures, Is.EqualTo(new[] { Jump }));
            Assert.That(session.Seen[0].Time, chosen == JumpStyle.Hop ? Is.LessThan(2) : Is.GreaterThan(4));
        }

        [Test]
        public void LandingFromAHopThatDoesNotCountIsNoCrouch([ValueSource(nameof(FrameRates))] double rate)
        {
            var player = new SyntheticPlayer { Hop = SyntheticPlayer.Jump(1, 0.5f, 0.25f, 0.7f) };
            Assert.That(Play(player, 4, rate).Gestures, Is.Empty);
        }

        [Test]
        public void ThrowingUpTheArmsWhileHoppingIsOneJump([Values] JumpStyle chosen)
        {
            var player = new SyntheticPlayer
            {
                Hop = SyntheticPlayer.Jump(1.1, 0.5f),
                Arms = Both(1, 0.1, 0.8f)
            };
            Assert.That(Play(player, 4, style: chosen).Gestures, Is.EqualTo(new[] { Jump }));
        }

        [Test]
        public void WorksWithoutVisibleLegs()
        {
            var player = new SyntheticPlayer { Arms = Both(1, 0.2, 0.8f), LegsHidden = time => time > 0.5 };
            Assert.That(Play(player, 3).Gestures, Is.EqualTo(new[] { Jump }));
        }

        [Test]
        public void RaisedInACrouchIsNoJumpAndNotLaterEither()
        {
            var player = new SyntheticPlayer
            {
                Squat = SyntheticPlayer.Pulse(1, 2, 0.6f),
                Arms = Both(2, 2, 0.8f)
            };
            Assert.That(Play(player, 6).Gestures, Is.EqualTo(new[] { Crouch }));
        }

        [Test]
        public void EveryActionWorksWhileJogging([Values(0.003f, 0.01f, 0.015f)] float noise)
        {
            for (int seed = 0; seed < 20; seed++)
            {
                var player = new SyntheticPlayer(seed)
                {
                    Noise = noise,
                    Lean = time => SyntheticPlayer.Pulse(3, 0.3, 0.6f)(time)
                        + SyntheticPlayer.Pulse(4.5, 0.3, -0.6f)(time),
                    Arms = Both(6, 0.2, 0.7f),
                    Squat = SyntheticPlayer.Pulse(8, 0.4, 0.6f)
                };
                player.March(0, 10, 130, 0.35f, 0.06f);
                Assert.That(
                    Play(player, 10).Gestures, Is.EqualTo(new[] { Right, Left, Jump, Crouch }), $"seed {seed}");
            }
        }

        [Test]
        public void RaisingTheHandsDoesNotDisturbThePace()
        {
            var player = new SyntheticPlayer { Arms = Both(4, 0.3, 0.8f) };
            player.March(0, 8, 130, 0.35f, 0.06f);
            MotionSession session = Play(player, 8);
            Assert.That(session.Paces.Where(item => item.Time > 3).Min(item => item.Pace), Is.GreaterThan(0.7f));
        }

        [TestCase(MotionSensitivity.Gentle, 1)]
        [TestCase(MotionSensitivity.Standard, 0)]
        public void GentleNeedsLess(MotionSensitivity sensitivity, int expected)
        {
            // Both hands 0.18 torso lengths above the shoulders.
            var player = new SyntheticPlayer { Noise = 0.001f, Arms = Both(1, 0.5, 0.5533f) };
            var session = new MotionSession(player, 30, MotionSettings.For(sensitivity));
            session.Interpreter.Jump = JumpStyle.RaisedHands;
            Assert.That(session.Until(4).Seen.Count, Is.EqualTo(expected));
        }

        // Heights of both hands above the shoulders, pose by pose.
        [TestCase(1, -1f, -1f, 0.5f, 0.5f, 0.5f)]
        [TestCase(1, -1f, -1f, 0.5f, 0.5f, -1f, 0.5f, 0.5f)]
        [TestCase(1, -1f, -1f, 0.25f, 0.25f, 0.1f, 0.1f, 0.25f, 0.25f)]
        [TestCase(2, -1f, -1f, 0.5f, 0.5f, -0.2f, -0.2f, 0.5f, 0.5f)]
        [TestCase(0, -1f, -1f, 0.5f, -1f, 0.5f, -1f)]
        [TestCase(0, -1f, 0.5f, 0.5f)]
        public void TwoPosesInARowDecide(int jumps, params float[] heights)
        {
            var detector = new HandsDetector(new MotionSettings());
            Assert.That(heights.Count(height => Raised(detector, height)), Is.EqualTo(jumps));
        }

        [Test]
        public void ResetForgetsAMovementInProgress()
        {
            var detector = new HandsDetector(new MotionSettings());
            Raised(detector, -1f);
            Raised(detector, -1f);
            Raised(detector, 0.5f);
            detector.Reset();
            bool[] after = { Raised(detector, -1f), Raised(detector, 0.5f), Raised(detector, 0.5f) };
            Assert.That(after, Has.None.True, "the hands were not seen low for long enough");
        }

        private static bool Raised(HandsDetector detector, float height)
        {
            const float Torso = 0.2f;
            var frame = new PoseFrame();
            frame[BodyPoint.LeftWrist] = frame[BodyPoint.RightWrist] = new PosePoint(0f, height * Torso, 1f);
            return detector.Update(frame, Torso);
        }

        private static Func<double, (float Left, float Right)> Both(double start, double hold, float amount)
        {
            Func<double, float> raise = SyntheticPlayer.Pulse(start, hold, amount, 0.35);
            return time => (raise(time), raise(time));
        }

        private static MotionSession Play(
            SyntheticPlayer player, double end, double rate = 30, JumpStyle style = JumpStyle.RaisedHands)
        {
            var session = new MotionSession(player, rate);
            session.Interpreter.Jump = style;
            return session.Until(end);
        }
    }
}
