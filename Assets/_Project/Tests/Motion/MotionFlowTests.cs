using System;
using System.Linq;
using MoveRush.Motion;
using MoveRush.Motion.Flow;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    /// <summary>From the camera to the run, and back into it after an interruption.</summary>
    public sealed class MotionFlowTests
    {
        [Test]
        public void PlayerIsLedToTheRun()
        {
            FlowSession session = new FlowSession(new SyntheticPlayer()).Start();
            Assert.That(session.Stages, Is.EqualTo(new[]
            {
                MotionStage.Searching, MotionStage.Calibrating, MotionStage.Practice,
                MotionStage.Ready, MotionStage.Countdown, MotionStage.Running
            }));
        }

        [TestCase(CameraStatus.AwaitingPermission)]
        [TestCase(CameraStatus.Denied)]
        [TestCase(CameraStatus.Failed)]
        public void NothingHappensWithoutPictures(CameraStatus status)
        {
            var session = new FlowSession(new SyntheticPlayer());
            session.Flow.SetCamera(status);
            session.Flow.Recalibrate();
            session.Until(5);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.NoCamera));
            Assert.That(session.Flow.Camera, Is.EqualTo(status));
        }

        [Test]
        public void BadPlaceIsExplained()
        {
            var session = new FlowSession(new SyntheticPlayer { LegsHidden = time => time < 3 });
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(2);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Positioning));
            Assert.That(session.Flow.Search.Issue, Is.EqualTo(CalibrationIssue.LegsNotVisible));
            session.Until(6);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Practice));
        }

        [Test]
        public void PracticeEndsWhenEveryMovementWasShown()
        {
            var player = new SyntheticPlayer
            {
                Lean = time => SyntheticPlayer.Pulse(4, 0.3, -0.6f)(time) + SyntheticPlayer.Pulse(5, 0.3, 0.6f)(time),
                Hop = SyntheticPlayer.Jump(6.5, 0.4f),
                Squat = SyntheticPlayer.Pulse(8, 0.4, 0.6f)
            };
            player.March(9.5, 12, 110, 0.3f, 0.04f);
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(9.3);
            Assert.That(session.Flow.Practised, Is.EqualTo(PracticeMoves.All & ~PracticeMoves.March));
            session.Until(12);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Ready));
            Assert.That(session.Gestures, Is.Empty, "practice controls nothing");
        }

        [Test]
        public void RunCannotStartBeforeThePlayerStandsStill()
        {
            var session = new FlowSession(new SyntheticPlayer());
            Assert.That(session.Flow.StartRun(0), Is.False);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            Assert.That(session.Flow.StartRun(session.Now), Is.False);
            session.Flow.EndPractice();
            Assert.That(session.Flow.StartRun(session.Now), Is.False);
            session.UntilReady();
            Assert.That(session.Flow.StartRun(session.Now), Is.True);
        }

        [Test]
        public void RunCannotStartWithoutThePlayer()
        {
            var player = new SyntheticPlayer();
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            session.Flow.EndPractice();
            session.UntilReady();
            double gone = session.Now;
            player.Hidden = time => time > gone && time < gone + 3;
            session.Until(gone + 2);
            Assert.That(session.Flow.CanStart, Is.False);
            session.Until(gone + 5);
            Assert.That(session.Flow.CanStart, Is.True);
        }

        [Test]
        public void MovementsDuringTheCountdownDoNothing()
        {
            var player = new SyntheticPlayer();
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            session.Flow.EndPractice();
            session.UntilReady();
            double start = session.Now;
            player.Lean = SyntheticPlayer.Pulse(start + 1, 0.3, 0.6f);
            player.Hop = SyntheticPlayer.Jump(start + 2.2, 0.4f);
            session.Flow.StartRun(start);
            session.Until(start + 6);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
            Assert.That(session.Gestures, Is.Empty);
        }

        [Test]
        public void CountdownShowsTheSecondsLeft()
        {
            var timer = new StartTimer();
            timer.Start(10, 3f);
            Assert.That(timer.Left, Is.EqualTo(3f));
            Assert.That(timer.IsOver(12.75), Is.False);
            Assert.That(timer.Left, Is.EqualTo(0.25f));
            Assert.That(timer.IsOver(13.5), Is.True);
            Assert.That(timer.Left, Is.Zero);
        }

        [Test]
        public void LeaningAtTheEndOfTheCountdownDelaysTheStart()
        {
            var player = new SyntheticPlayer();
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            session.Flow.EndPractice();
            session.UntilReady();
            double start = session.Now;
            player.Lean = SyntheticPlayer.Pulse(start, 4, 0.5f, 0.05);
            session.Flow.StartRun(start);
            session.Until(start + 3.9);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Returning));
            session.Until(MotionStage.Running);
            Assert.That(session.Now, Is.GreaterThan(start + 7));
            Assert.That(session.Gestures, Is.Empty);
        }

        [Test]
        public void JoggingPlayerGetsIntoTheRunAndBack(
            [Values(90f, 120f, 150f)] float stepsPerMinute, [Values(0.05f, 0.15f)] float bounce)
        {
            var player = new SyntheticPlayer { Noise = 0.008f };
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            session.Flow.EndPractice();
            session.UntilReady();
            double start = session.Now;
            player.March(start + 0.2, start + 60, stepsPerMinute, 0.3f, bounce);
            session.Flow.StartRun(start);
            session.Until(start + 3.2);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
            player.Hidden = time => time > start + 8 && time < start + 10;
            session.Until(start + 9);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Lost));
            session.Until(start + 15);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
            Assert.That(session.Stages, Does.Not.Contain(MotionStage.Positioning));
            Assert.That(session.Gestures, Is.Empty);
        }

        [Test]
        public void HeldLeanOrCrouchIsNoJogging([Values(0.25f, -0.25f)] float lean, [Values(0f, 0.25f)] float squat)
        {
            var player = new SyntheticPlayer();
            FlowSession session = new FlowSession(player).Start();
            double pause = session.Now;
            player.Lean = SyntheticPlayer.Pulse(pause, 6, lean);
            player.Squat = SyntheticPlayer.Pulse(pause, 6, squat);
            session.Flow.Pause();
            session.Until(pause + 1);
            session.Flow.Resume();
            session.Until(pause + 5);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Returning));
        }

        [Test]
        public void LostPlayerStopsTheRunAndComesBackThroughACountdown()
        {
            var player = new SyntheticPlayer();
            FlowSession session = new FlowSession(player).Start();
            double gone = session.Now + 1;
            player.Hidden = time => time > gone && time < gone + 3;
            session.Until(gone + 1);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Lost));
            Assert.That(session.Flow.IsInRun, Is.True);
            Assert.That(session.Flow.IsMarching, Is.False);
            session.Stages.Clear();
            session.Until(gone + 9);
            Assert.That(
                session.Stages,
                Is.EqualTo(new[] { MotionStage.Returning, MotionStage.Countdown, MotionStage.Running }));
        }

        [Test]
        public void FrozenCameraStopsTheRun()
        {
            FlowSession session = new FlowSession(new SyntheticPlayer()).Start();
            session.IsFrozen = true;
            session.Until(session.Now + 1);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Lost));
        }

        [Test]
        public void ReturningToAnotherPlaceMeasuresAgainAndGoesOn()
        {
            var player = new SyntheticPlayer();
            FlowSession session = new FlowSession(player).Start();
            double gone = session.Now + 1;
            player.Hidden = time => time > gone && time < gone + 2;
            player.Walk = time => time < gone + 1 ? 0f : 0.9f;
            session.Stages.Clear();
            session.Until(gone + 20);
            Assert.That(session.Stages, Does.Contain(MotionStage.Calibrating));
            Assert.That(session.Stages, Does.Not.Contain(MotionStage.Practice));
            Assert.That(session.Stages, Does.Not.Contain(MotionStage.Ready), "the run is not over");
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
        }

        [Test]
        public void UnpluggedCameraInterruptsAndMeasuresAgain()
        {
            FlowSession session = new FlowSession(new SyntheticPlayer()).Start();
            session.Flow.SetCamera(CameraStatus.Missing);
            session.Until(session.Now + 1);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.NoCamera));
            Assert.That(session.Flow.IsInRun, Is.True);
            session.Stages.Clear();
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Running, 15);
            Assert.That(session.Stages, Does.Contain(MotionStage.Calibrating));
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
        }

        [Test]
        public void CameraThatFreezesDuringTheCalibrationIsNotCalledCalibrating()
        {
            var session = new FlowSession(new SyntheticPlayer());
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(1);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Calibrating));
            session.IsFrozen = true;
            session.Until(2);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Searching));
            Assert.That(session.Flow.Search.Progress, Is.Zero);
        }

        [Test]
        public void SamePictureAgainIsNotANewPose()
        {
            var flow = new MotionFlow(new MotionSettings());
            var stages = new System.Collections.Generic.List<MotionStage>();
            var frame = new PoseFrame();
            var player = new SyntheticPlayer();
            flow.SetCamera(CameraStatus.Working);
            flow.StageChanged += stages.Add;
            for (int i = 0; i < 90; i++)
            {
                player.Pose(Math.Min(i / 30.0, 1.0), frame);
                flow.Process(frame, i / 30.0);
                flow.Advance(i / 30.0);
            }

            Assert.That(stages, Is.EqualTo(new[] { MotionStage.Calibrating, MotionStage.Searching }));
        }

        [Test]
        public void PlayerCanPauseAndGoOn()
        {
            var player = new SyntheticPlayer();
            FlowSession session = new FlowSession(player).Start();
            double pause = session.Now;
            player.Lean = SyntheticPlayer.Pulse(pause + 1, 0.3, 0.6f);
            session.Flow.Pause();
            session.Until(pause + 10);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Paused));
            Assert.That(session.Gestures, Is.Empty);
            session.Stages.Clear();
            session.Flow.Resume();
            session.Until(pause + 15);
            Assert.That(
                session.Stages,
                Is.EqualTo(new[] { MotionStage.Returning, MotionStage.Countdown, MotionStage.Running }));
        }

        [Test]
        public void LegsDoNothingDuringAPause()
        {
            var player = new SyntheticPlayer();
            FlowSession session = new FlowSession(player).Start();
            double start = session.Now;
            player.March(start, start + 20, 120, 0.3f, 0.04f);
            session.Until(start + 3);
            Assert.That(session.Flow.IsMarching, Is.True);
            Assert.That(session.Flow.Pace, Is.GreaterThan(0));
            session.Flow.Pause();
            session.Until(start + 5);
            Assert.That(session.Flow.IsMarching, Is.False);
            Assert.That(session.Flow.Pace, Is.Zero);
        }

        [Test]
        public void SlowlyWanderingAwayDoesNotInterruptTheRun()
        {
            var player = new SyntheticPlayer();
            FlowSession session = new FlowSession(player).Start();
            double start = session.Now;
            player.Walk = time => (float)Math.Min(Math.Max(time - start, 0) * 0.03, 0.9);
            session.Stages.Clear();
            session.Until(start + 35);
            Assert.That(session.Stages, Is.Empty);
            Assert.That(session.Gestures, Is.Empty);
        }

        [Test]
        public void PracticeIsNotAskedForTwice()
        {
            var session = new FlowSession(new SyntheticPlayer());
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            session.Flow.EndPractice();
            session.Flow.Recalibrate();
            session.Stages.Clear();
            session.Until(session.Now + 5);
            Assert.That(session.Stages, Is.EqualTo(new[] { MotionStage.Calibrating, MotionStage.Ready }));
        }

        [Test]
        public void NothingButThePlayerEndsAPause()
        {
            var player = new SyntheticPlayer();
            FlowSession session = new FlowSession(player).Start();
            double pause = session.Now;
            player.Hidden = time => time > pause + 1 && time < pause + 3;
            session.Flow.Pause();
            session.Until(pause + 6);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Paused));
            session.Flow.SetCamera(CameraStatus.Missing);
            session.Until(pause + 7);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.NoCamera));
            session.Stages.Clear();
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(pause + 14);
            Assert.That(
                session.Stages,
                Is.EqualTo(new[] { MotionStage.Searching, MotionStage.Calibrating, MotionStage.Paused }));
            session.Flow.Resume();
            session.Until(pause + 19);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
        }

        [Test]
        public void PauseWithoutARunIsIgnoredAndEndsWithTheRun()
        {
            var session = new FlowSession(new SyntheticPlayer());
            session.Flow.Pause();
            session.Start();
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
            session.Flow.Pause();
            session.Flow.EndRun();
            session.UntilReady();
            session.Flow.StartRun(session.Now);
            session.Until(session.Now + 4);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Running));
        }

        [Test]
        public void AnotherCameraMeasuresAgain()
        {
            var session = new FlowSession(new SyntheticPlayer());
            session.Flow.SetCamera(CameraStatus.Working, "front");
            session.Until(MotionStage.Practice);
            session.Flow.SetCamera(CameraStatus.Working, "front");
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Practice));
            session.Flow.SetCamera(CameraStatus.Working, "side");
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Searching));
        }

        [Test]
        public void EndedRunDoesNotStartAgainByItself()
        {
            var player = new SyntheticPlayer();
            FlowSession session = new FlowSession(player).Start();
            double gone = session.Now + 0.5;
            player.Hidden = time => time > gone && time < gone + 2;
            session.Until(gone + 1);
            session.Flow.EndRun();
            session.Until(gone + 10);
            Assert.That(session.Flow.Stage, Is.EqualTo(MotionStage.Ready));
            Assert.That(session.Flow.CanStart, Is.True);
        }

        [Test]
        public void OneBadPoseGivesNoAdvice()
        {
            var player = new SyntheticPlayer { LegsHidden = time => Math.Abs(time - 1) < 0.02 };
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(MotionStage.Practice);
            Assert.That(session.Stages, Is.EqualTo(
                new[] { MotionStage.Searching, MotionStage.Calibrating, MotionStage.Practice }));
        }

        [Test]
        public void CameraThatFreezesAtOnceLeavesNoProgress()
        {
            var session = new FlowSession(new SyntheticPlayer());
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(0.2);
            Assert.That(session.Flow.Search.Progress, Is.GreaterThan(0f));
            session.IsFrozen = true;
            session.Until(1);
            Assert.That(session.Flow.Search.Progress, Is.Zero);
        }

        [Test]
        public void AdviceDoesNotFlicker()
        {
            // Feet at the edge of the picture are seen again and again for a moment.
            var player = new SyntheticPlayer { LegsHidden = time => time % 0.5 > 0.15 };
            var session = new FlowSession(player);
            session.Flow.SetCamera(CameraStatus.Working);
            session.Until(5);
            Assert.That(session.Stages, Is.EqualTo(new[] { MotionStage.Searching, MotionStage.Positioning }));
            Assert.That(session.Flow.Search.Issue, Is.EqualTo(CalibrationIssue.LegsNotVisible));
        }
    }
}
