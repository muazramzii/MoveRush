using System;
using System.Linq;
using MoveRush.Motion;
using MoveRush.Motion.Detection;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    /// <summary>Nobody steps during a jump or a crouch. The runner goes on nevertheless.</summary>
    public sealed class KeepRunningTests
    {
        public enum Move
        {
            Hop,
            RaisedHands,
            Crouch,
            LongCrouch
        }

        [Test]
        public void WhoGoesOnAfterAMovementKeepsRunning(
            [Values] Move move,
            [Values(15, 30, 60)] double rate,
            [Values(90f, 130f)] float cadence,
            [Values] bool sameLeg)
        {
            for (int i = 0; i < 8; i++)
            {
                double start = 5 + (i * 0.09);
                SyntheticPlayer player = Marching(cadence);
                double end = Do(player, move, start);
                player.Stand(move == Move.Hop ? start - 0.3 : start, end, sameLeg);
                MotionSession session = Play(player, move, rate).Until(10);
                Assert.That(session.Seen.Count, Is.EqualTo(1));
                Assert.That(
                    session.Paces.Where(item => item.Time > 3).Min(item => item.Pace),
                    Is.GreaterThan(0.35f),
                    $"start {start}");
                Assert.That(
                    session.Interpreter.StepsPerMinute,
                    Is.EqualTo(cadence).Within(cadence * 0.15f),
                    "the pause is no slow step");
            }
        }

        [Test]
        public void WhoStopsAfterAMovementStopsRunning([Values] Move move)
        {
            SyntheticPlayer player = Marching(130);
            double end = Do(player, move, 5);
            player.Stand(5, 100);
            MotionSession session = Play(player, move).Until(12);
            Assert.That(session.Seen.Count, Is.EqualTo(1));
            Assert.That(session.Paces.Where(item => item.Time > 7.5).Max(item => item.Pace), Is.Zero);
            Assert.That(session.Paces.Last(item => item.Pace > 0f).Time, Is.GreaterThan(end - 0.5));
        }

        [Test]
        public void MovementsWithoutMarchingDoNotRun([Values] Move move)
        {
            var player = new SyntheticPlayer();
            Do(player, move, 1);
            MotionSession session = Play(player, move).Until(5);
            Assert.That(session.Seen.Count, Is.EqualTo(1));
            Assert.That(session.Paces.Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void AMovementLongAfterTheLastStepDoesNotRun([Values] Move move)
        {
            SyntheticPlayer player = Marching(130);
            player.Stand(3, 100);
            Do(player, move, 5);
            MotionSession session = Play(player, move).Until(8);
            Assert.That(session.Seen.Count, Is.EqualTo(1));
            Assert.That(session.Paces.Where(item => item.Time > 4.9).Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void JumpingAgainAndAgainIsNoMarching()
        {
            SyntheticPlayer player = Marching(130);
            player.Stand(4, 100);
            Func<double, (float Hips, float Feet)>[] hops =
                Enumerable.Range(0, 6).Select(i => SyntheticPlayer.Jump(4.6 + (i * 1.2), 0.4f)).ToArray();
            player.Hop = time => (hops.Sum(hop => hop(time).Hips), hops.Sum(hop => hop(time).Feet));
            MotionSession session = Play(player, Move.Hop).Until(12);
            Assert.That(session.Seen.Count, Is.EqualTo(6));
            Assert.That(session.Paces.Where(item => item.Time > 7).Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void HopsWithUnevenFeetAreNoSteps(
            [Values(15, 30, 60)] double rate,
            [Values(0.1f, 0.2f)] float higher,
            [Values(0.95f, 1f, 1.05f)] float size)
        {
            var player = new SyntheticPlayer();
            for (int i = 0; i < 6; i++)
            {
                double start = 5 + (i * 1.2);
                Func<double, (float Hips, float Feet)> before = player.Hop;
                Func<double, (float Hips, float Feet)> hop = SyntheticPlayer.Jump(start, 0.4f);
                player.Hop = time => time < start ? before(time) : hop(time);
                Func<double, (float Left, float Right)> legs = player.Legs;
                Func<double, float> foot = SyntheticPlayer.Pulse(start, 0.2, higher, 0.1);
                player.Legs = time => time < start ? legs(time) : (foot(time), 0f);
            }

            MotionSession session = Play(player, Move.Hop, rate).Resize(size).Until(13);
            Assert.That(session.Seen.Count, Is.EqualTo(6));
            Assert.That(session.Paces.Max(item => item.Pace), Is.Zero);
        }

        [Test]
        public void WhoJumpsOntoAStepCanRunThere()
        {
            const float Step = 0.3f;
            Func<double, (float Hips, float Feet)> up = SyntheticPlayer.Jump(1, 0.5f);
            var player = new SyntheticPlayer();
            player.Hop = time => time < 1.25
                ? up(time)
                : (Math.Max(up(time).Hips, Step), Math.Max(up(time).Feet, Step));
            player.March(3, 100, 130, 0.3f, 0.04f);
            MotionSession session = Play(player, Move.Hop).Until(8);
            Assert.That(session.Seen.Count, Is.EqualTo(1));
            Assert.That(session.Paces.Where(item => item.Time > 4).Min(item => item.Pace), Is.GreaterThan(0.35f));
        }

        // Further away the feet look as if they were off the floor all the time.
        [Test]
        public void WhoMovesFromOrToTheCameraKeepsRunning([Values(0.9f, 0.95f, 1.05f, 1.1f)] float size)
        {
            SyntheticPlayer player = Marching(130);
            double end = Do(player, Move.Hop, 7);
            player.Stand(6.7, end);
            MotionSession session = Play(player, Move.Hop).Resize(size).Until(12);
            Assert.That(session.Seen.Count, Is.EqualTo(1));
            Assert.That(session.Paces.Where(item => item.Time > 3).Min(item => item.Pace), Is.GreaterThan(0.35f));
        }

        // Steps at 0 and 0.5 seconds, then a movement.
        [TestCase(1.5, true)]
        [TestCase(1.7, false)]
        public void MovementHasToFollowTheLastStepSoon(double moment, bool runs)
        {
            MarchDetector march = TwoSteps();
            march.Advance(moment, 0.1f);
            Assert.That(march.IsActive, Is.False, "two quick steps are over by then");
            march.Bridge(moment);
            Assert.That(march.IsActive, Is.EqualTo(runs));
        }

        [Test]
        public void OnlyAStepAllowsTheNextBridge()
        {
            MarchDetector march = TwoSteps();
            march.Bridge(1);
            march.Bridge(2);
            march.Advance(2.6, 0.1f);
            Assert.That(march.IsActive, Is.False);
            march.Update(0.3f, 0f, 2.7, 0.1f);
            march.Bridge(3);
            march.Advance(4.4, 0.1f);
            Assert.That(march.IsActive, Is.True);
        }

        [Test]
        public void ABridgeIsNoSlowStep()
        {
            MarchDetector march = TwoSteps();
            march.Bridge(0.9);
            march.Update(0.3f, 0f, 1.9, 0.1f);
            Assert.That(march.StepsPerMinute, Is.EqualTo(120f).Within(0.1f));
        }

        [Test]
        public void MarchingAgainStartsWithoutTheOldRhythm()
        {
            MarchDetector march = TwoSteps();
            march.Advance(5, 0.1f);
            march.Update(0.3f, 0f, 5.1, 0.1f);
            Assert.That(march.IsActive, Is.True);
            Assert.That(march.StepsPerMinute, Is.Zero);
        }

        [Test]
        public void ResetForgetsTheLastStep()
        {
            MarchDetector march = TwoSteps();
            march.Reset();
            march.Bridge(0.6);
            Assert.That(march.IsActive, Is.False);
        }

        private static MarchDetector TwoSteps()
        {
            var march = new MarchDetector(new MotionSettings(), 0f);
            march.Update(0.3f, 0f, 0, 0f);
            march.Update(-0.3f, 0f, 0.5, 0.5f);
            Assert.That(march.IsActive, Is.True);
            return march;
        }

        private static SyntheticPlayer Marching(float cadence)
        {
            var player = new SyntheticPlayer();
            player.March(0, 100, cadence, 0.3f, 0.04f);
            return player;
        }

        // Returns the time at which the player stands again.
        private static double Do(SyntheticPlayer player, Move move, double start)
        {
            switch (move)
            {
                case Move.Hop:
                    player.Hop = SyntheticPlayer.Jump(start, 0.4f);
                    return start + 0.65;
                case Move.RaisedHands:
                    Func<double, float> raise = SyntheticPlayer.Pulse(start, 0.3, 0.7f, 0.35);
                    player.Arms = time => (raise(time), raise(time));
                    return start + 1;
                default:
                    double hold = move == Move.Crouch ? 0.3 : 0.8;
                    player.Squat = SyntheticPlayer.Pulse(start, hold, 0.6f);
                    return start + hold + 0.6;
            }
        }

        private static MotionSession Play(SyntheticPlayer player, Move move, double rate = 30)
        {
            var session = new MotionSession(player, rate);
            session.Interpreter.Jump = move == Move.RaisedHands ? JumpStyle.RaisedHands : JumpStyle.Hop;
            return session;
        }
    }
}
