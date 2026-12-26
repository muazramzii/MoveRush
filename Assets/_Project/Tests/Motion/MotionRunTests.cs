using System;
using System.Collections.Generic;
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
        /// <summary>
        /// The first hit ends a run, so one movement that is missed, late or invented is enough to
        /// fail. The drawn player stops marching for every jump and crouch, as people do.
        /// </summary>
        [Test]
        public void APlayerWhoAnswersEveryObstacleReachesTheEnd(
            [Values] JumpStyle style, [Values(1u, 20u, 300u)] uint seed)
        {
            var player = new SyntheticPlayer();
            var camera = new FlowSession(player);
            camera.Flow.Controls.Choose(style);
            camera.Start();
            var game = new CoinSprintSession(seed);
            double start = camera.Now;
            player.March(start, start + 200, 130, 0.3f, 0.05f);
            var answers = new CourseAnswers(player, game.Course, style);
            Connect(camera, game, () => answers.Follow(camera.Now, game.Run));
            camera.Until(start + 126);

            CoinSprintRun run = game.Run;
            Assert.That(run.IsCrashed, Is.False, $"hit row {run.Cleared} after {run.Tick / 50f} seconds");
            Assert.That(run.IsFinished, Is.True);
            Assert.That(run.Cleared, Is.GreaterThan(50));
            Assert.That(run.Coins, Is.GreaterThan(150));
            Assert.That(camera.Gestures, Is.EqualTo(answers.Given.Take(camera.Gestures.Count)));
            Assert.That(answers.Given.Count - camera.Gestures.Count, Is.InRange(0, 1));
            Assert.That(game.Issue, Is.EqualTo(RankingIssue.None));

            CoinSprintRun counted = game.Trace.Replay(new CoinSprintCourse(seed));
            Assert.That(counted.Coins, Is.EqualTo(run.Coins));
            Assert.That(counted.DistanceMm, Is.EqualTo(run.DistanceMm));
        }

        [Test]
        public void RunnerIsLowForAsLongAsThePlayer([Values(0.3, 1.0, 3.0)] double hold)
        {
            var player = new SyntheticPlayer();
            FlowSession camera = new FlowSession(player).Start();
            var game = new CoinSprintSession(1);
            double start = camera.Now;
            player.March(start, start + 200, 130, 0.3f, 0.05f);
            player.Stand(start + 2, start + 2.4 + hold);
            player.Squat = SyntheticPlayer.Pulse(start + 2, hold, 0.6f);
            double low = 0;
            int stops = 0;
            Connect(camera, game, () =>
            {
                low += camera.Flow.IsCrouching ? 1.0 / 30 : 0;
                Assert.That(game.Run.IsFinished || game.Run.IsSliding == camera.Flow.IsCrouching, Is.True);
                stops += camera.Now > start + 1.5 && !camera.Flow.IsMarching ? 1 : 0;
            });
            camera.Until(start + 4 + hold);
            Assert.That(low, Is.EqualTo(hold + 0.2).Within(0.15));
            Assert.That(stops, Is.Zero, "the runner must not stop under a gate");
        }

        [Test]
        public void RunnerStaysWithAPlayerWhoWalksFromLaneToLane()
        {
            var player = new SyntheticPlayer();
            var camera = new FlowSession(player);
            camera.Flow.Controls.Choose(LaneStyle.Position);
            camera.Start();
            var game = new CoinSprintSession(7);
            double start = camera.Now;
            var random = new Random(7);
            var stops = Enumerable.Range(1, 39).Select(i => (start + (i * 3), random.Next(3) - 1f)).ToArray();
            player.Walk = PositionTests.Path(0.4, stops);
            Connect(camera, game);
            foreach ((double time, float place) in stops)
            {
                // Two lanes take 0.8 seconds. Nobody marches here, so no obstacle gets in the way.
                camera.Until(time + 1.3);
                Assert.That(game.Run.TargetLane - CoinSprintRules.StartLane, Is.EqualTo((int)place), $"at {time - start}");
            }

            Assert.That(game.Issue, Is.EqualTo(RankingIssue.None));
            CoinSprintRun counted = game.Trace.Replay(new CoinSprintCourse(7));
            Assert.That(counted.TargetLane, Is.EqualTo(game.Run.TargetLane));
        }

        [Test]
        public void StandingStillCollectsNothing()
        {
            FlowSession camera = new FlowSession(new SyntheticPlayer()).Start();
            var game = new CoinSprintSession(7);
            Connect(camera, game);
            camera.Until(camera.Now + 125);
            Assert.That(game.Run.IsFinished, Is.True);
            Assert.That(game.Run.DistanceMm, Is.Zero);
            Assert.That(game.Trace.Entries, Is.Empty);
        }

        private static void Connect(FlowSession camera, CoinSprintSession game, Action afterwards = null)
        {
            var commands = new Dictionary<MotionGesture, RunCommand>
            {
                [MotionGesture.Left] = RunCommand.Left,
                [MotionGesture.Right] = RunCommand.Right,
                [MotionGesture.Jump] = RunCommand.Jump
            };
            camera.Played = (gesture, seconds) =>
            {
                camera.Flow.RunnerLane = game.Run.TargetLane - CoinSprintRules.StartLane;
                game.SetPaused(camera.Flow.Stage != MotionStage.Running);
                game.SetMarching(camera.Flow.IsMarching);
                game.SetDucking(camera.Flow.IsCrouching);
                if (commands.TryGetValue(gesture, out RunCommand command))
                {
                    game.Press(command);
                }

                game.Advance(seconds);
                afterwards?.Invoke();
            };
        }
    }
}
