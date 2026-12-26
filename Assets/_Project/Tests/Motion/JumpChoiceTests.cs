using System;
using MoveRush.Motion;
using MoveRush.Motion.Flow;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    /// <summary>Choosing how to ask for a jump, from the practice to the end of a run.</summary>
    public sealed class JumpChoiceTests
    {
        [Test]
        public void PracticeAsksForTheNewWay()
        {
            var player = new SyntheticPlayer { Hop = SyntheticPlayer.Jump(4, 0.4f) };
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(5);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.Jump));

            Assert.That(session.Flow.Controls.Choose(JumpStyle.RaisedHands), Is.True);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.None));
            player.Hop = SyntheticPlayer.Jump(6, 0.4f);
            session.Until(7);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.None), "a hop does not count any more");

            player.Arms = Raise(7.5);
            session.Until(9);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.Jump));
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Practice), "the player is not measured again");
        }

        [Test]
        public void ChoosingTheSameWayKeepsWhatWasShown()
        {
            var session = new FlowSession(new SyntheticPlayer { Hop = SyntheticPlayer.Jump(4, 0.4f) });
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(5);
            Assert.That(session.Flow.Controls.Choose(JumpStyle.Hop), Is.True);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.Jump));
        }

        [Test]
        public void ChoosingAfterThePracticeDoesNotStartItAgain()
        {
            var player = new SyntheticPlayer();
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            session.Flow.EndPractice();
            session.UntilReady();
            Assert.That(session.Flow.Controls.Choose(JumpStyle.RaisedHands), Is.True);
            Assert.That(session.Flow.StartRun(session.Now), Is.True);
            session.Until(MotionStage.Running);
            player.Arms = Raise(session.Now + 0.5);
            session.Until(session.Now + 2);
            Assert.That(session.Gestures, Is.EqualTo(new[] { MotionGesture.Jump }));
        }

        [Test]
        public void ChoiceIsFixedFromTheCountdownToTheEndOfTheRun()
        {
            var session = new FlowSession(new SyntheticPlayer());
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            session.Flow.EndPractice();
            session.UntilReady();
            session.Flow.StartRun(session.Now);
            Assert.That(session.Flow.Controls.Choose(JumpStyle.RaisedHands), Is.False, "countdown");
            session.Until(MotionStage.Running);
            session.Flow.Pause();
            Assert.That(session.Flow.Controls.Choose(JumpStyle.RaisedHands), Is.False, "pause");
            Assert.That(session.Flow.Controls.Jump, Is.EqualTo(JumpStyle.Hop));
            session.Flow.EndRun();
            Assert.That(session.Flow.Controls.Choose(JumpStyle.RaisedHands), Is.True);
        }

        [Test]
        public void HandsRaisedInTheCountdownDoNothingLater()
        {
            var player = new SyntheticPlayer();
            var session = new FlowSession(player);
            session.Flow.Controls.Choose(JumpStyle.RaisedHands);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            session.Flow.EndPractice();
            session.UntilReady();
            double start = session.Now;
            session.Flow.StartRun(start);
            player.Arms = time => Raise(start + 1, 4)(time).Left > 0f ? Raise(start + 1, 4)(time) : Raise(start + 8)(time);
            session.Until(start + 7.5);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
            Assert.That(session.Gestures, Is.Empty);
            session.Until(start + 10);
            Assert.That(session.Gestures, Is.EqualTo(new[] { MotionGesture.Jump }));
        }

        [Test]
        public void ChoiceSurvivesANewCalibration()
        {
            var player = new SyntheticPlayer();
            var session = new FlowSession(player);
            session.Flow.Controls.Choose(JumpStyle.RaisedHands);
            session.Start();
            session.Flow.SetCamera(CameraStatus.Missing);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Running, 15);
            player.Arms = Raise(session.Now + 0.5);
            session.Until(session.Now + 2);
            Assert.That(session.Gestures, Is.EqualTo(new[] { MotionGesture.Jump }));
        }

        private static Func<double, (float Left, float Right)> Raise(double start, double hold = 0.2)
        {
            Func<double, float> raise = SyntheticPlayer.Pulse(start, hold, 0.8f, 0.35);
            return time => (raise(time), raise(time));
        }
    }
}
