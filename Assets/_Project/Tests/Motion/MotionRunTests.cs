using System;
using MoveRush.Motion;
using MoveRush.Motion.Flow;
using MoveRush.Simulation.CoinSprint;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    /// <summary>
    /// The whole way from drawn poses to counted coins. The replay is what the server does with the
    /// trace, so both have to agree.
    /// </summary>
    public sealed class MotionRunTests
    {
        private const uint Seed = 20270104;

        [Test]
        public void MarchingThroughACourseGivesTheCoinsThatAReplayCounts([Values] JumpStyle style)
        {
            var player = new SyntheticPlayer();
            var camera = new FlowSession(player);
            camera.Flow.ChooseJump(style);
            camera.Start();
            var game = new CoinSprintSession(Seed);
            double start = camera.Now;
            player.March(start, start + 200, 130, 0.3f, 0.05f);
            player.Lean = time => SyntheticPlayer.Pulse(start + 12, 0.3, 0.6f)(time)
                + SyntheticPlayer.Pulse(start + 30, 0.3, -0.6f)(time);
            if (style == JumpStyle.Hop)
            {
                player.Hop = SyntheticPlayer.Jump(start + 20, 0.4f);
            }
            else
            {
                Func<double, float> raise = SyntheticPlayer.Pulse(start + 20, 0.2, 0.7f, 0.35);
                player.Arms = time => (raise(time), raise(time));
            }

            player.Squat = SyntheticPlayer.Pulse(start + 25, 0.4, 0.6f);
            player.Hidden = time => time > start + 40 && time < start + 43;
            Connect(camera, game);
            camera.Until(start + 150);

            Assert.That(game.Run.IsFinished, Is.True);
            Assert.That(game.Issue, Is.EqualTo(RankingIssue.None));
            Assert.That(game.Run.Coins, Is.GreaterThan(0));
            Assert.That(camera.Gestures, Is.EqualTo(new[]
            {
                MotionGesture.Right, MotionGesture.Jump, MotionGesture.Crouch, MotionGesture.Left
            }));

            CoinSprintRun counted = game.Trace.Replay(new CoinSprintCourse(Seed));
            Assert.That(counted.Coins, Is.EqualTo(game.Run.Coins));
            Assert.That(counted.Hits, Is.EqualTo(game.Run.Hits));
            Assert.That(counted.DistanceMm, Is.EqualTo(game.Run.DistanceMm));
        }

        [Test]
        public void StandingStillCollectsNothing()
        {
            FlowSession camera = new FlowSession(new SyntheticPlayer()).Start();
            var game = new CoinSprintSession(Seed);
            Connect(camera, game);
            camera.Until(camera.Now + 125);
            Assert.That(game.Run.IsFinished, Is.True);
            Assert.That(game.Run.DistanceMm, Is.Zero);
            Assert.That(game.Trace.Entries, Is.Empty);
        }

        private static void Connect(FlowSession camera, CoinSprintSession game)
        {
            camera.Played = (gesture, seconds) =>
            {
                game.SetPaused(camera.Flow.Stage != MotionStage.Running);
                game.SetMarching(camera.Flow.IsMarching);
                switch (gesture)
                {
                    case MotionGesture.Left:
                        game.Press(RunCommand.Left);
                        break;
                    case MotionGesture.Right:
                        game.Press(RunCommand.Right);
                        break;
                    case MotionGesture.Jump:
                        game.Press(RunCommand.Jump);
                        break;
                    case MotionGesture.Crouch:
                        game.Press(RunCommand.Slide);
                        break;
                }

                game.Advance(seconds);
            };
        }
    }
}
