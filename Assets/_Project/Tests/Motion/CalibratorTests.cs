using System;
using MoveRush.Motion;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    public class CalibratorTests
    {
        [Test]
        public void NeedsTwoSecondsOfStanding([Values(15, 30, 60)] double rate)
        {
            Calibrator calibrator = Run(new SyntheticPlayer(), 1.9, rate);
            Assert.That(calibrator.IsComplete, Is.False);
            Assert.That(calibrator.Progress, Is.InRange(0.85f, 0.99f));
            Assert.That(Run(new SyntheticPlayer(), 2.2, rate).IsComplete, Is.True);
        }

        [Test]
        public void FindsTheStanceDespiteNoise()
        {
            BodyBaseline baseline = Run(new SyntheticPlayer { Noise = 0.006f }, 3).Baseline;
            Assert.That(baseline.Posture.Torso, Is.EqualTo(SyntheticPlayer.Torso).Within(0.004f));
            Assert.That(baseline.Posture.ShoulderX, Is.Zero.Within(0.003f));
            Assert.That(baseline.SideSway, Is.InRange(0.001f, 0.05f));
        }

        [Test]
        public void UnsteadyModelIsNotMistakenForMovement([Values(15, 30, 60)] double rate)
        {
            Assert.That(Run(new SyntheticPlayer { Noise = 0.02f }, 2.5, rate).IsComplete, Is.True);
        }

        [Test]
        public void SlowWalkingIsNoStance()
        {
            var player = new SyntheticPlayer { Walk = time => (float)(time * 0.15) };
            Assert.That(Run(player, 6).IsComplete, Is.False);
        }

        [Test]
        public void MovingStartsAgain()
        {
            var player = new SyntheticPlayer { Walk = SyntheticPlayer.Pulse(1.5, 9, 0.5f) };
            Assert.That(Run(player, 2.5).IsComplete, Is.False);
            Assert.That(Run(player, 4.5).IsComplete, Is.True);
        }

        [Test]
        public void LeaningStartsAgain()
        {
            var player = new SyntheticPlayer { Lean = SyntheticPlayer.Pulse(1.5, 9, 0.4f) };
            Assert.That(Run(player, 2.5).IsComplete, Is.False);
        }

        [Test]
        public void HiddenBodyNeverCompletes()
        {
            Calibrator calibrator = Run(new SyntheticPlayer { Hidden = _ => true }, 10);
            Assert.That(calibrator.Progress, Is.Zero);
            Assert.That(calibrator.Issue, Is.EqualTo(CalibrationIssue.BodyNotVisible));
        }

        [Test]
        public void ExplainsWhatToChange()
        {
            Assert.That(IssueOf(new SyntheticPlayer { LegsHidden = _ => true }), Is.EqualTo(CalibrationIssue.LegsNotVisible));
            Assert.That(IssueOf(new SyntheticPlayer { Scale = 1.4f }), Is.EqualTo(CalibrationIssue.TooClose));
            Assert.That(IssueOf(new SyntheticPlayer { Scale = 0.4f }), Is.EqualTo(CalibrationIssue.TooFar));
            Assert.That(IssueOf(new SyntheticPlayer { Walk = _ => 1.5f }), Is.EqualTo(CalibrationIssue.OffCentre));
            Assert.That(IssueOf(new SyntheticPlayer { Facing = 0.2f }), Is.EqualTo(CalibrationIssue.TurnedAway));
            Assert.That(IssueOf(new SyntheticPlayer { Facing = -1f }), Is.EqualTo(CalibrationIssue.SidesSwapped));
        }

        [Test]
        public void FeetBelowThePictureAreNotMeasured()
        {
            // The model guesses such feet inside the picture, with a confidence of up to 0.77.
            Assert.That(IssueOf(new SyntheticPlayer { LegConfidence = 0.77f }), Is.EqualTo(CalibrationIssue.LegsNotVisible));
            Assert.That(Run(new SyntheticPlayer { LegConfidence = 0.87f }, 2.2).IsComplete, Is.True);
        }

        [Test]
        public void OneWrongPoseDoesNotStartAgain()
        {
            var player = new SyntheticPlayer { Hidden = time => Math.Abs(time - 1) < 0.02 };
            Assert.That(Run(player, 2.2).IsComplete, Is.True);
        }

        private static CalibrationIssue IssueOf(SyntheticPlayer player)
        {
            Calibrator calibrator = Run(player, 3);
            Assert.That(calibrator.IsComplete, Is.False);
            return calibrator.Issue;
        }

        private static Calibrator Run(SyntheticPlayer player, double seconds, double rate = 30)
        {
            var calibrator = new Calibrator(new MotionSettings());
            var frame = new PoseFrame();
            for (int i = 0; i / rate < seconds; i++)
            {
                player.Pose(i / rate, frame);
                calibrator.Add(frame);
            }

            return calibrator;
        }
    }
}
