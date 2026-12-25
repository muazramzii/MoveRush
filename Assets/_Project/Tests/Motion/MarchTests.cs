using System;
using System.Linq;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    public class MarchTests
    {
        [Test]
        public void MarchingGivesAPaceAndNoGestures(
            [Values(15, 30, 60)] double rate, [Values(60f, 100f, 160f)] float cadence)
        {
            var player = new SyntheticPlayer();
            player.March(1, 20, cadence, 0.3f, cadence > 120f ? 0.08f : 0.03f);
            MotionSession session = new MotionSession(player, rate).Until(19);

            Assert.That(session.Gestures, Is.Empty);
            Assert.That(session.Paces.First(item => item.Pace > 0f).Time, Is.LessThan(1.45));
            Assert.That(
                session.Paces.Where(item => item.Time > 3).Min(item => item.Pace), Is.GreaterThan(0.3f));
            Assert.That(session.Interpreter.StepsPerMinute, Is.EqualTo(cadence).Within(cadence * 0.12f));
        }

        [Test]
        public void FasterMarchingIsFasterUpToTheCap()
        {
            float[] paces = new[] { 90f, 120f, 150f, 190f }.Select(cadence =>
            {
                var player = new SyntheticPlayer();
                player.March(0, 12, cadence, 0.3f, 0.05f);
                return new MotionSession(player, 60).Until(12).Paces
                    .Where(item => item.Time > 6).Average(item => item.Pace);
            }).ToArray();
            Assert.That(paces[1], Is.GreaterThan(paces[0] + 0.1f));
            Assert.That(paces[2], Is.GreaterThan(paces[1] + 0.1f));
            Assert.That(paces[3], Is.EqualTo(1f).Within(0.02f));
        }

        [Test]
        public void SmallStepsCount()
        {
            // The real network reports about 40% of a drawn step, and some people barely lift their feet.
            var player = new SyntheticPlayer();
            player.March(0, 12, 120, 0.1f, 0.02f);
            MotionSession session = new MotionSession(player).Until(12);
            Assert.That(session.Interpreter.StepsPerMinute, Is.EqualTo(120f).Within(12f));
            Assert.That(session.Paces.Where(item => item.Time > 3).Min(item => item.Pace), Is.GreaterThan(0.6f));
        }

        [Test]
        public void ShakyPosesAreNoSteps([Values(0.003f, 0.01f)] float noise)
        {
            var player = new SyntheticPlayer { Noise = noise };
            MotionSession session = new MotionSession(player).Until(60);
            Assert.That(session.Paces.Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void LeaningIsNoStep([Values(-0.6f, 0.6f)] float lean)
        {
            // Through the real network the legs of somebody who leans differ by up to 0.09.
            var player = new SyntheticPlayer
            {
                Lean = SyntheticPlayer.Pulse(1, 0.3, lean),
                Legs = time => (SyntheticPlayer.Pulse(1, 0.3, 0.09f)(time), 0f)
            };
            MotionSession session = new MotionSession(player).Until(4);
            Assert.That(session.Gestures.Count(), Is.EqualTo(1));
            Assert.That(session.Paces.Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void StoppingEndsThePaceSoon()
        {
            var player = new SyntheticPlayer();
            player.March(0, 5, 130, 0.3f, 0.05f);
            MotionSession session = new MotionSession(player).Until(8);
            Assert.That(session.Paces.Where(item => item.Time > 6.8).Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void TheSameLegCanStartAgainAfterAPause()
        {
            Func<double, float> first = SyntheticPlayer.Pulse(1, 0, 0.3f);
            Func<double, float> second = SyntheticPlayer.Pulse(4, 0, 0.3f);
            var player = new SyntheticPlayer { Legs = time => (first(time) + second(time), 0f) };
            MotionSession session = new MotionSession(player).Until(4.3);
            Assert.That(session.Paces.Where(item => item.Time > 3 && item.Time < 4).Max(item => item.Pace), Is.Zero);
            Assert.That(session.Interpreter.IsMarching, Is.True);
        }

        [Test]
        public void ShakingOneLegDoesNotKeepRunning()
        {
            var player = new SyntheticPlayer
            {
                Legs = time => (time > 1 ? 0.3f * Math.Max(0f, (float)Math.Sin(time * 12)) : 0f, 0f)
            };
            MotionSession session = new MotionSession(player).Until(12);
            Assert.That(session.Paces.Where(item => item.Time > 3).Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void ImpossiblyFastStepsDoNotKeepRunning()
        {
            var player = new SyntheticPlayer();
            player.March(1, 12, 480, 0.4f, 0f);
            MotionSession session = new MotionSession(player, 60).Until(12);
            Assert.That(session.Paces.Where(item => item.Time > 3).Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void BouncingOnBothFeetIsNoMarch()
        {
            var player = new SyntheticPlayer
            {
                Bounce = time => time > 1 ? 0.1f * (float)Math.Abs(Math.Sin(time * 8)) : 0f
            };
            MotionSession session = new MotionSession(player).Until(10);
            Assert.That(session.Gestures, Is.Empty);
            Assert.That(session.Paces.Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void WanderingWhileMarchingIsForgiven()
        {
            var player = new SyntheticPlayer { Walk = time => (float)Math.Max(0, time) * 0.03f };
            player.March(0, 15, 120, 0.3f, 0.05f);
            MotionSession session = new MotionSession(player).Until(15);
            Assert.That(session.Gestures, Is.Empty);
            Assert.That(session.Interpreter.NeedsCalibration, Is.False);
        }

        [Test]
        public void WanderingFarAwayAsksForACalibration()
        {
            var player = new SyntheticPlayer { Walk = time => (float)Math.Max(0, time) * 0.03f };
            MotionSession session = new MotionSession(player).Until(35);
            Assert.That(session.Interpreter.NeedsCalibration, Is.True);
        }
    }
}
