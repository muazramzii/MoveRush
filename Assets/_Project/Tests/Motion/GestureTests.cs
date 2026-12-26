using System;
using System.Linq;
using MoveRush.Motion;
using NUnit.Framework;
using static MoveRush.Motion.MotionGesture;

namespace MoveRush.Tests.Motion
{
    public class GestureTests
    {
        private static readonly double[] FrameRates = { 15, 24, 30, 60 };

        [Test]
        public void StandingStillDoesNothing([ValueSource(nameof(FrameRates))] double rate)
        {
            MotionSession session = new MotionSession(new SyntheticPlayer { Noise = 0.006f }, rate).Until(60);
            Assert.That(session.Gestures, Is.Empty);
            Assert.That(session.Paces.Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void OneLeanIsOneLane([ValueSource(nameof(FrameRates))] double rate, [Values(-1, 1)] int side)
        {
            var player = new SyntheticPlayer { Lean = SyntheticPlayer.Pulse(1, 2, side * 0.6f) };
            MotionSession session = new MotionSession(player, rate).Until(5);
            Assert.That(session.Gestures, Is.EqualTo(new[] { side > 0 ? Right : Left }));
            Assert.That(session.Seen[0].Time, Is.LessThan(1.35));
        }

        [Test]
        public void SteppingAsideWorksLikeLeaning()
        {
            var player = new SyntheticPlayer { Walk = SyntheticPlayer.Pulse(1, 0.3, 0.6f) };
            Assert.That(new MotionSession(player).Until(4).Gestures, Is.EqualTo(new[] { Right }));
        }

        [Test]
        public void RepeatedLeansKeepTheirOrder()
        {
            Func<double, float>[] leans = Enumerable.Range(0, 20)
                .Select(i => SyntheticPlayer.Pulse(1 + (i * 0.8), 0.1, i % 3 == 0 ? -0.55f : 0.55f, 0.18))
                .ToArray();
            var player = new SyntheticPlayer { Lean = time => leans.Sum(lean => lean(time)) };
            MotionGesture[] expected = Enumerable.Range(0, 20).Select(i => i % 3 == 0 ? Left : Right).ToArray();
            Assert.That(new MotionSession(player).Until(18).Gestures, Is.EqualTo(expected));
        }

        [Test]
        public void MirroredAndTurnedCamerasKeepLeftAndRight(
            [Values] bool mirrored, [Values] bool onItsSide)
        {
            var player = new SyntheticPlayer
            {
                PictureMirrored = mirrored,
                CameraOnItsSide = onItsSide,
                Lean = SyntheticPlayer.Pulse(1, 0.3, 0.6f)
            };
            Assert.That(new MotionSession(player).Until(3).Gestures, Is.EqualTo(new[] { Right }));
        }

        [Test]
        public void JumpIsReportedOnceOnTheWayUp(
            [ValueSource(nameof(FrameRates))] double rate, [Values(0.3f, 0.5f, 0.8f)] float height)
        {
            var player = new SyntheticPlayer { Hop = SyntheticPlayer.Jump(1, height) };
            MotionSession session = new MotionSession(player, rate).Until(4);
            Assert.That(session.Gestures, Is.EqualTo(new[] { Jump }));

            double peak = 1 + Math.Sqrt(2.0 * height / 19.6);
            Assert.That(session.Seen[0].Time, Is.InRange(1.0, Math.Max(peak, 1 + (4 / rate))));
        }

        [Test]
        public void HoppingRepeatedlyIsOneJumpEach()
        {
            Func<double, (float Hips, float Feet)>[] hops = Enumerable.Range(0, 10)
                .Select(i => SyntheticPlayer.Jump(1 + (i * 1.2), 0.4f, 0.2f)).ToArray();
            var player = new SyntheticPlayer
            {
                Hop = time => (hops.Sum(hop => hop(time).Hips), hops.Sum(hop => hop(time).Feet))
            };
            Assert.That(
                new MotionSession(player).Until(14).Gestures, Is.EqualTo(Enumerable.Repeat(Jump, 10)));
        }

        [Test]
        public void CrouchIsReportedOnceAndStandingUpIsNoJump(
            [ValueSource(nameof(FrameRates))] double rate, [Values(0.1, 2.0)] double hold)
        {
            var player = new SyntheticPlayer { Squat = SyntheticPlayer.Pulse(1, hold, 0.6f) };
            MotionSession session = new MotionSession(player, rate).Until(5);
            Assert.That(session.Gestures, Is.EqualTo(new[] { Crouch }));
            Assert.That(session.Interpreter.IsCrouching, Is.False);
        }

        [Test]
        public void HipsAloneAreNeitherJumpNorCrouch([Values(-0.5f, 0.5f)] float amount)
        {
            // Loose clothes and poor light move the estimated hips while the rest stays.
            Func<double, float> hips = SyntheticPlayer.Pulse(1, 0.4, amount);
            var player = new SyntheticPlayer
            {
                Hop = time => (hips(time), 0f),
                Bow = hips
            };
            Assert.That(new MotionSession(player).Until(3).Gestures, Is.Empty);
        }

        [Test]
        public void LivelyMarchingIsNoJump([ValueSource(nameof(FrameRates))] double rate)
        {
            var player = new SyntheticPlayer { BounceOffTheFloor = 0f };
            player.March(0, 10, 150, 0.4f, 0.25f);
            Assert.That(new MotionSession(player, rate).Until(10).Gestures, Is.Empty);
        }

        [Test]
        public void OneWrongPoseIsNoJump([ValueSource(nameof(FrameRates))] double rate)
        {
            var player = new SyntheticPlayer
            {
                Hop = time => Math.Abs(time - 2) < 0.5 / rate ? (0.5f, 0.5f) : (0f, 0f)
            };
            Assert.That(new MotionSession(player, rate).Until(4).Gestures, Is.Empty);
        }

        [Test]
        public void SlowRiseIsNoJump()
        {
            // Someone who walks away from a low camera rises in the picture.
            Func<double, float> rise = SyntheticPlayer.Pulse(1, 0.5, 0.35f, 1.5);
            for (int seed = 0; seed < 40; seed++)
            {
                var player = new SyntheticPlayer(seed) { Hop = time => (rise(time), rise(time)) };
                Assert.That(new MotionSession(player).Until(6).Gestures, Is.Empty, $"seed {seed}");
            }
        }

        [Test]
        public void BendingForAJumpIsNoCrouch(
            [ValueSource(nameof(FrameRates))] double rate,
            [Values(0.25f, 0.4f)] float before,
            [Values(0.25f, 0.55f)] float after)
        {
            var player = new SyntheticPlayer { Hop = SyntheticPlayer.Jump(1, 0.4f, before, after) };
            Assert.That(new MotionSession(player, rate).Until(4).Gestures, Is.EqualTo(new[] { Jump }));
        }

        [Test]
        public void BowingIsNoCrouch()
        {
            var player = new SyntheticPlayer { Bow = SyntheticPlayer.Pulse(1, 1, 0.5f) };
            Assert.That(new MotionSession(player).Until(4).Gestures, Is.Empty);
        }

        [Test]
        public void CrouchRightAfterLandingStillCounts()
        {
            var player = new SyntheticPlayer
            {
                Hop = SyntheticPlayer.Jump(1, 0.4f),
                Squat = SyntheticPlayer.Pulse(1.45, 1, 0.6f)
            };
            Assert.That(new MotionSession(player).Until(5).Gestures, Is.EqualTo(new[] { Jump, Crouch }));
        }

        [Test]
        public void ActionsWorkWhileJogging([ValueSource(nameof(FrameRates))] double rate)
        {
            var player = new SyntheticPlayer
            {
                Lean = time => SyntheticPlayer.Pulse(3, 0.3, -0.6f)(time)
                    + SyntheticPlayer.Pulse(5, 0.3, 0.6f)(time),
                Squat = SyntheticPlayer.Pulse(7, 0.4, 0.65f)
            };
            player.March(0, 10, 150, 0.35f, 0.08f);
            MotionSession session = new MotionSession(player, rate).Until(10);
            Assert.That(session.Gestures, Is.EqualTo(new[] { Left, Right, Crouch }));
        }

        [Test]
        public void UnsteadyModelDoesNotHideMovements([Values(0.01f, 0.015f)] float noise)
        {
            for (int seed = 0; seed < 20; seed++)
            {
                var player = new SyntheticPlayer(seed)
                {
                    Noise = noise,
                    Lean = SyntheticPlayer.Pulse(3, 0.3, 0.6f),
                    Hop = SyntheticPlayer.Jump(5, 0.4f),
                    Squat = SyntheticPlayer.Pulse(7, 0.4, 0.6f)
                };
                player.March(0, 9, 130, 0.3f, 0.06f);
                Assert.That(
                    new MotionSession(player).Until(9).Gestures,
                    Is.EqualTo(new[] { Right, Jump, Crouch }),
                    $"seed {seed}");
            }
        }

        [Test]
        public void EverySensitivityRecognisesClearMovements([Values] MotionSensitivity sensitivity)
        {
            var player = new SyntheticPlayer
            {
                Lean = SyntheticPlayer.Pulse(1, 0.3, 0.7f),
                Hop = SyntheticPlayer.Jump(3, 0.5f),
                Squat = SyntheticPlayer.Pulse(5, 0.4, 0.7f)
            };
            MotionSession session =
                new MotionSession(player, 30, MotionSettings.For(sensitivity)).Until(7);
            Assert.That(session.Gestures, Is.EqualTo(new[] { Right, Jump, Crouch }));
        }

        [TestCase(0f, 1)]
        [TestCase(0.09f, 0)]
        public void PeopleWhoSwayNeedLargerMovements(float sway, int expected)
        {
            var player = new SyntheticPlayer { Lean = SyntheticPlayer.Pulse(1, 0.4, 0.42f) };
            BodyBaseline measured = MotionSession.Calibrate(player);
            var baseline = new BodyBaseline(measured.Posture, sway, measured.HeightSway, measured.LegSway);
            Assert.That(new MotionSession(player, baseline).Until(3).Seen.Count, Is.EqualTo(expected));
        }

        [TestCase(0.01f, 0.35f)]
        [TestCase(0.08f, 0.4f)]
        [TestCase(0.5f, 0.49f)]
        public void ThresholdsFollowTheSwayWithinBounds(float sway, float expected)
        {
            Assert.That(MotionSettings.AboveSway(0.35f, sway), Is.EqualTo(expected).Within(1e-5f));
        }

        [Test]
        public void SizeInThePictureDoesNotMatter([Values(0.6f, 0.8f, 1.1f)] float scale)
        {
            var player = new SyntheticPlayer
            {
                Scale = scale,
                Lean = SyntheticPlayer.Pulse(1, 0.3, -0.6f),
                Hop = SyntheticPlayer.Jump(3, 0.5f)
            };
            Assert.That(new MotionSession(player).Until(5).Gestures, Is.EqualTo(new[] { Left, Jump }));
        }

        [Test]
        public void WhoJumpsOntoAStepCanJumpAgain()
        {
            const float Step = 0.3f;
            Func<double, (float Hips, float Feet)> up = SyntheticPlayer.Jump(1, 0.5f);
            Func<double, (float Hips, float Feet)> again = SyntheticPlayer.Jump(4, 0.5f);
            var player = new SyntheticPlayer
            {
                Hop = time => time < 1.25 ? up(time)
                    : time < 3 ? (Math.Max(up(time).Hips, Step), Math.Max(up(time).Feet, Step))
                    : (again(time).Hips + Step, again(time).Feet + Step)
            };
            Assert.That(new MotionSession(player).Until(6).Gestures, Is.EqualTo(new[] { Jump, Jump }));
        }

        // Further away the feet look as if they never touched the floor again.
        [Test]
        public void MovementsFollowAJumpSoonAfterMovingFromOrToTheCamera(
            [Values(15, 30, 60)] double rate, [Values(0.9f, 0.95f, 1.05f, 1.1f)] float size)
        {
            Func<double, (float Hips, float Feet)> first = SyntheticPlayer.Jump(5, 0.4f);
            Func<double, (float Hips, float Feet)> second = SyntheticPlayer.Jump(6, 0.4f);
            var player = new SyntheticPlayer
            {
                Hop = time => time < 6 ? first(time) : second(time),
                Squat = SyntheticPlayer.Pulse(7, 0.3, 0.6f)
            };
            MotionSession session = new MotionSession(player, rate).Resize(size).Until(9);
            Assert.That(session.Gestures, Is.EqualTo(new[] { Jump, Jump, Crouch }));
        }
    }
}
