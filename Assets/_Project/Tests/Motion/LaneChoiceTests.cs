using System;
using MoveRush.Motion;
using MoveRush.Motion.Flow;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    /// <summary>Choosing how to ask for a lane, from the practice to the end of a run.</summary>
    public sealed class LaneChoiceTests
    {
        [Test]
        public void ComingBackFromTheLeftIsNotRight()
        {
            var player = new SyntheticPlayer { Walk = PositionTests.Path(0.4, (4, -1f), (6, 0f)) };
            FlowSession session = Practise(player, LaneStyle.Position);
            session.Until(8);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.Left));

            double now = session.Now;
            player.Walk = PositionTests.Path(0.4, (now + 1, 1f));
            session.Until(now + 3);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.Left | PracticeMoves.Right));
        }

        [Test]
        public void PracticeAsksForBothLanesInTheNewWay()
        {
            var player = new SyntheticPlayer { Lean = SyntheticPlayer.Pulse(4, 0.4, 0.6f) };
            FlowSession session = Practise(player, LaneStyle.Lean);
            session.Until(6);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.Right));
            Assert.That(session.Flow.Controls.Choose(LaneStyle.Position), Is.True);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.None));
        }

        [Test]
        public void StandingBesideTheMiddleIsNoLeanAfterTheChange()
        {
            var player = new SyntheticPlayer { Walk = PositionTests.Path(0.4, (4, -1f), (8, 0f)) };
            FlowSession session = Practise(player, LaneStyle.Position);
            session.Until(6);
            session.Flow.Controls.Choose(LaneStyle.Lean);
            session.Until(10);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.None));

            player.Lean = SyntheticPlayer.Pulse(11, 0.4, -0.6f);
            session.Until(13);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.Left));
        }

        [Test]
        public void ChoiceIsFixedDuringTheRun()
        {
            FlowSession session = new FlowSession(new SyntheticPlayer()).Start();
            Assert.That(session.Flow.Controls.Choose(LaneStyle.Position), Is.False);
            Assert.That(session.Flow.Controls.Lanes, Is.EqualTo(LaneStyle.Lean));
            session.Flow.EndRun();
            Assert.That(session.Flow.Controls.Choose(LaneStyle.Position), Is.True);
        }

        [Test]
        public void LanesStayWhereTheyAreAfterAnInterruption([Values(-1, 0, 1)] int lane)
        {
            var player = new SyntheticPlayer();
            var session = new FlowSession(player);
            session.Flow.Controls.Choose(LaneStyle.Position);
            session.Start();
            double start = session.Now;
            player.Walk = PositionTests.Path(0.4, (start + 1, lane), (start + 14, 0f));
            player.Hidden = time => time > start + 4 && time < start + 6;
            session.Until(start + 3);
            session.Flow.RunnerLane = lane;
            session.Gestures.Clear();

            session.Until(start + 13);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
            Assert.That(session.Flow.Side, Is.EqualTo(lane));
            Assert.That(session.Gestures, Is.Empty);

            session.Until(start + 14.4);
            Assert.That(session.Flow.Side, Is.Zero);
            Assert.That(session.Gestures.Count, Is.EqualTo(Math.Abs(lane)));
        }

        [Test]
        public void RunnerComesToAPlayerWhoReturnsInAnotherLane()
        {
            var player = new SyntheticPlayer();
            var session = new FlowSession(player);
            session.Flow.Controls.Choose(LaneStyle.Position);
            session.Start();
            double start = session.Now;
            player.Walk = PositionTests.Path(0.4, (start + 4, 1f));
            player.Hidden = time => time > start + 3 && time < start + 5;
            session.Until(MotionStage.Lost);
            session.Until(MotionStage.Running);
            Assert.That(session.Gestures, Is.Empty, "nothing moves during the countdown");
            session.Until(session.Now + 0.7);
            Assert.That(session.Gestures[0], Is.EqualTo(MotionGesture.Right));
        }

        [Test]
        public void PlayerStepsBackWhenTheLanesDoNotFitIntoThePicture()
        {
            var player = new SyntheticPlayer { CameraOnItsSide = true };
            var session = new FlowSession(player);
            session.Flow.Controls.Choose(LaneStyle.Position);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(5);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Positioning));
            Assert.That(session.Flow.Search.Issue, Is.EqualTo(CalibrationIssue.TooClose));

            player.Scale = 0.6f;
            session.Until(MotionStage.Practice);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Practice));
        }

        // Sizes that were tried with the real networks. At 0.65 they missed steps in the lanes at the side.
        [TestCase(0.65f, MotionStage.Positioning)]
        [TestCase(0.6f, MotionStage.Practice)]
        public void PlayerNeedsAsMuchRoomAsTheNetworks(float size, MotionStage expected)
        {
            var player = new SyntheticPlayer { CameraOnItsSide = true, Scale = size };
            var session = new FlowSession(player);
            session.Flow.Controls.Choose(LaneStyle.Position);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(6);
            Assert.That(session.Flow.Stage, Is.EqualTo(expected));
        }

        [Test]
        public void PlayerComesToTheMiddleWhenOneLaneDoesNotFit()
        {
            var player = new SyntheticPlayer { CameraOnItsSide = true, Scale = 0.6f, Walk = _ => 0.4f };
            var session = new FlowSession(player);
            session.Flow.Controls.Choose(LaneStyle.Position);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(5);
            Assert.That(session.Flow.Search.Issue, Is.EqualTo(CalibrationIssue.OffCentre));
        }

        [Test]
        public void ChoosingLanesWithoutRoomMeasuresThePlayerAgain()
        {
            var player = new SyntheticPlayer { CameraOnItsSide = true };
            FlowSession session = Practise(player, LaneStyle.Lean);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Practice), "leaning needs no room");
            session.Flow.Controls.Choose(LaneStyle.Position);
            session.Until(session.Now + 3);
            Assert.That(session.Flow.Search.Issue, Is.EqualTo(CalibrationIssue.TooClose));

            session.Flow.Controls.Choose(LaneStyle.Lean);
            session.Until(MotionStage.Practice);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Practice));
        }

        [Test]
        public void ChoosingLanesWithRoomKeepsTheCalibration()
        {
            FlowSession session = Practise(new SyntheticPlayer(), LaneStyle.Lean);
            session.Stages.Clear();
            session.Flow.Controls.Choose(LaneStyle.Position);
            session.Until(session.Now + 3);
            Assert.That(session.Stages, Is.Empty);
        }

        private static FlowSession Practise(SyntheticPlayer player, LaneStyle style)
        {
            var session = new FlowSession(player);
            session.Flow.Controls.Choose(style);
            session.Flow.SetCamera(CameraStatus.Working);
            return session.Until(MotionStage.Practice);
        }
    }
}
