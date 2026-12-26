using System;
using System.Linq;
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
            camera.Flow.Controls.Choose(style);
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
        public void InterruptingTheStepsForAMovementCostsNoDistance()
        {
            CoinSprintSession steady = PlayWithMovements(pauses: false);
            CoinSprintSession interrupted = PlayWithMovements(pauses: true);
            Assert.That(interrupted.Run.DistanceMm, Is.EqualTo(steady.Run.DistanceMm));
            Assert.That(interrupted.Run.Coins, Is.EqualTo(steady.Run.Coins));
        }

        [Test]
        public void RunnerStaysWithAPlayerWhoWalksFromLaneToLane()
        {
            var player = new SyntheticPlayer();
            var camera = new FlowSession(player);
            camera.Flow.Controls.Choose(LaneStyle.Position);
            camera.Start();
            var game = new CoinSprintSession(Seed);
            double start = camera.Now;
            player.March(start, start + 200, 130, 0.3f, 0.05f);
            var random = new Random(7);
            var stops = Enumerable.Range(1, 39).Select(i => (start + (i * 3), random.Next(3) - 1f)).ToArray();
            player.Walk = PositionTests.Path(0.4, stops);
            Connect(camera, game);
            foreach ((double time, float place) in stops)
            {
                // Two lanes take 0.8 seconds, and a runner who has just stumbled needs as long again.
                camera.Until(time + 2.5);
                Assert.That(game.Run.TargetLane - CoinSprintRules.StartLane, Is.EqualTo((int)place), $"at {time - start}");
            }

            Assert.That(game.Run.Hits, Is.GreaterThan(3), "the runner has to stumble in this test");
            Assert.That(game.Issue, Is.EqualTo(RankingIssue.None));
            CoinSprintRun counted = game.Trace.Replay(new CoinSprintCourse(Seed));
            Assert.That(counted.Coins, Is.EqualTo(game.Run.Coins));
            Assert.That(counted.TargetLane, Is.EqualTo(game.Run.TargetLane));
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

        // Ten jumps and ten crouches in turn, one every four seconds.
        private static CoinSprintSession PlayWithMovements(bool pauses)
        {
            var player = new SyntheticPlayer();
            FlowSession camera = new FlowSession(player).Start();
            var game = new CoinSprintSession(Seed);
            double start = camera.Now;
            player.March(start, start + 200, 130, 0.3f, 0.05f);
            player.Hop = SyntheticPlayer.Jumps(
                0.4f, Enumerable.Range(0, 10).Select(i => start + 6 + (i * 8)).ToArray());
            for (int i = 0; i < 10; i++)
            {
                double jump = start + 6 + (i * 8);
                double crouch = jump + 4;
                Func<double, float> squat = player.Squat;
                Func<double, float> low = SyntheticPlayer.Pulse(crouch, 0.4, 0.6f);
                player.Squat = time => time < crouch - 1 ? squat(time) : low(time);
                if (pauses)
                {
                    player.Stand(jump - 0.3, jump + 0.65);
                    player.Stand(crouch, crouch + 1);
                }
            }

            Connect(camera, game);
            camera.Until(start + 125);
            Assert.That(game.Run.IsFinished, Is.True);
            Assert.That(camera.Gestures.Count, Is.EqualTo(20));
            return game;
        }

        private static void Connect(FlowSession camera, CoinSprintSession game)
        {
            camera.Played = (gesture, seconds) =>
            {
                camera.Flow.RunnerLane = game.Run.TargetLane - CoinSprintRules.StartLane;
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
