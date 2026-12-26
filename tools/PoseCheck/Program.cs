using System;
using System.Collections.Generic;
using System.Linq;
using MoveRush.Motion;
using MoveRush.Motion.Flow;
using MoveRush.Tests.Motion;

namespace MoveRush.Tools.PoseCheck
{
    /// <summary>Usage: PoseCheck python networks.py models scenario [picture.png]</summary>
    internal static class Program
    {
        // Difference in pace that a player would hardly notice.
        private const double PaceTolerance = 0.1;
        private const int FirstSecond = (int)(1 / Session.FrameTime);

        // Camera noise as a share of full brightness.
        private const float NormalNoise = 0.02f;

        private static readonly MotionGesture[] EachOnce =
        {
            MotionGesture.Right, MotionGesture.Left, MotionGesture.Jump, MotionGesture.Crouch
        };

        private static int Main(string[] arguments)
        {
            if (arguments.Length < 4)
            {
                Console.Error.WriteLine("Usage: PoseCheck python networks.py models scenario [picture.png]");
                return 2;
            }

            string name = arguments[3];
            using var networks = new NetworkProcess(arguments[0], arguments[1], arguments[2]);
            (Session session, bool passed) = Play(name, networks);
            if (arguments.Length > 4)
            {
                networks.Save(arguments[4]);
            }

            Console.WriteLine($"{(passed ? "PASSED" : "FAILED")} {name}: {session.Pictures} pictures, covered in {session.Covered}");
            Console.WriteLine("  stages    " + string.Join(" ", session.Seen.Stages));
            Console.WriteLine("  gestures  " + Describe(session.Seen.Gestures));
            Console.WriteLine("  perfect   " + Describe(session.Drawn.Gestures));
            if (session.Seen.Paces.Count > 0)
            {
                Console.WriteLine($"  pace      average {session.Seen.Paces.Average():0.00}, perfect {session.Drawn.Paces.Average():0.00}");
                Console.WriteLine("  " + string.Join("\n  ", session.Errors()));
            }

            return passed ? 0 : 1;
        }

        private static (Session Session, bool Passed) Play(string name, NetworkProcess networks)
        {
            switch (name)
            {
                case "whole-way":
                    return WholeWay(networks);
                case "feet-cut-off":
                    return FeetCutOff(networks);
                case "marching":
                    return Marching(networks, null);
                case "standing":
                    return EachGesture(networks, new SyntheticPlayer(), NormalNoise, false);
                case "stranger":
                    return Marching(networks, new SyntheticPlayer
                    {
                        Scale = 0.75f,
                        Walk = time => (float)(((time * 0.35) % 6) - 3)
                    });
                case "in-front":
                    return InFront(networks, 1.2f, time => (time - 9) * 2.5);
                case "in-front-slow":
                    return InFront(networks, 1f, time => (time - 11) * 0.7);
                case "in-front-close":
                    return InFront(networks, 1.6f, time => (time - 10) * 1.5);
                case "in-front-child":
                    return InFront(networks, 0.7f, time => (time - 10) * 1.5, stops: false);
                case "in-the-way":
                    return InFront(networks, 1.2f, time => Math.Min((time - 9) * 2.5, Math.Max(0, (time - 14) * 2.5)));
                case "raised-hands":
                    return RaisedHands(networks, new SyntheticPlayer(), 1f, 0.5);
                case "raised-hands-far":
                    return RaisedHands(networks, new SyntheticPlayer { Scale = 0.6f, ArmsAside = 0f }, 0.65f, 0.05);
                case "raised-hands-close":
                    return RaisedHands(networks, new SyntheticPlayer { Scale = 1.15f }, 1f, 0.3);
                case "interrupted":
                    return Interrupted(networks, JumpStyle.Hop);
                case "interrupted-hands":
                    return Interrupted(networks, JumpStyle.RaisedHands);
                case "by-position":
                    return ByPosition(networks, new SyntheticPlayer());
                case "by-position-mirrored":
                    return ByPosition(networks, new SyntheticPlayer { PictureMirrored = true });
                case "by-position-far":
                    return ByPosition(networks, new SyntheticPlayer { Scale = 0.6f });
                case "by-position-on-its-side":
                    return ByPosition(networks, new SyntheticPlayer { CameraOnItsSide = true, Scale = 0.6f });
                case "waving":
                    return EachGesture(networks, new SyntheticPlayer { Arms = Raise(1f, 0.3, 8, 10, 14, 15.5) }, NormalNoise);
                case "normal":
                    return EachGesture(networks, new SyntheticPlayer(), NormalNoise);
                case "mirrored":
                    return EachGesture(networks, new SyntheticPlayer { PictureMirrored = true }, NormalNoise);
                case "on-its-side":
                    return EachGesture(networks, new SyntheticPlayer { CameraOnItsSide = true, Scale = 0.6f }, NormalNoise);
                case "far":
                    return EachGesture(networks, new SyntheticPlayer { Scale = 0.6f }, NormalNoise);
                case "noisy":
                    return EachGesture(networks, new SyntheticPlayer(), 0.1f);
                default:
                    throw new ArgumentException("Unknown scenario: " + name);
            }
        }

        // Calibration, all movements in practice, a run, leaving the room and coming back.
        private static (Session, bool) WholeWay(NetworkProcess networks)
        {
            var player = new SyntheticPlayer();
            player.March(8, 100, 120, 0.35f, 0.04f);
            player.Lean = Sum(
                SyntheticPlayer.Pulse(3.5, 0.3, 0.6f),
                SyntheticPlayer.Pulse(4.5, 0.3, -0.6f),
                SyntheticPlayer.Pulse(17, 0.3, 0.6f),
                SyntheticPlayer.Pulse(18.5, 0.3, -0.6f),
                SyntheticPlayer.Pulse(33, 0.3, -0.6f));
            player.Hop = SyntheticPlayer.Jumps(0.5f, 6, 20.5);
            player.Squat = Sum(SyntheticPlayer.Pulse(7, 0.4, 0.6f), SyntheticPlayer.Pulse(22.5, 0.4, 0.6f));
            player.Hidden = time => time > 25 && time < 26.5;

            var session = new Session(networks, player, NormalNoise);
            session.Until(11);
            bool practised = session.Seen.Flow.Practised == PracticeMoves.All;
            bool started = Start(session);
            session.Until(35);
            return (session, practised && started
                && Reported(session, EachOnce.Append(MotionGesture.Left))
                && session.Seen.Stages.Contains(MotionStage.Lost)
                && session.Seen.Flow.Stage == MotionStage.Running);
        }

        // The hands replace the jump. One hop in between may not count.
        private static (Session, bool) RaisedHands(
            NetworkProcess networks, SyntheticPlayer player, float reach, double hold)
        {
            player.March(3, 100, 120, 0.35f, 0.04f);
            player.Lean = Sum(SyntheticPlayer.Pulse(9, 0.3, 0.6f), SyntheticPlayer.Pulse(10.5, 0.3, -0.6f));
            player.Arms = Raise(reach, hold, 12.5, 14.5);
            player.Squat = SyntheticPlayer.Pulse(16.5, 0.4, 0.6f);
            player.Hop = SyntheticPlayer.Jumps(0.5f, 18.5);
            var session = new Session(networks, player, NormalNoise, JumpStyle.RaisedHands);
            return (session, StartWithoutPractice(session, 20) && Reported(session, new[]
            {
                MotionGesture.Right, MotionGesture.Left, MotionGesture.Jump, MotionGesture.Jump, MotionGesture.Crouch
            }));
        }

        // The player stands on both feet for every jump and crouch. The runner may not stop with them.
        private static (Session, bool) Interrupted(NetworkProcess networks, JumpStyle jump)
        {
            var player = new SyntheticPlayer
            {
                Squat = Sum(SyntheticPlayer.Pulse(12, 0.4, 0.6f), SyntheticPlayer.Pulse(17, 0.4, 0.6f))
            };
            player.March(3, 100, 120, 0.35f, 0.04f);
            if (jump == JumpStyle.Hop)
            {
                player.Hop = SyntheticPlayer.Jumps(0.5f, 9.5, 14.5);
            }
            else
            {
                player.Arms = Raise(0.8f, 0.3, 9.5, 14.5);
            }

            double before = jump == JumpStyle.Hop ? 0.3 : 0;
            double after = jump == JumpStyle.Hop ? 0.65 : 1;
            player.Stand(9.5 - before, 9.5 + after);
            player.Stand(12, 13);
            player.Stand(14.5 - before, 14.5 + after, sameLeg: true);
            player.Stand(17, 18, sameLeg: true);
            var session = new Session(networks, player, NormalNoise, jump);
            return (session, StartWithoutPractice(session, 20)
                && Reported(session, new[]
                {
                    MotionGesture.Jump, MotionGesture.Crouch, MotionGesture.Jump, MotionGesture.Crouch
                })
                && session.Seen.Paces.Skip(FirstSecond).Min() > 0f);
        }

        // The place decides about the lane. The player jumps on the right, crouches on the left, and goes
        // from there straight to the other side. Leaning in the middle may not count.
        private static (Session, bool) ByPosition(NetworkProcess networks, SyntheticPlayer player)
        {
            player.March(3, 100, 120, 0.35f, 0.04f);
            player.Walk = Sum(
                SyntheticPlayer.Pulse(9, 2.6, 1f, 0.4),
                SyntheticPlayer.Pulse(15, 2.6, -1f, 0.4),
                SyntheticPlayer.Pulse(18, 20, 1f, 0.4));
            player.Hop = SyntheticPlayer.Jumps(0.5f, 10.7);
            player.Lean = SyntheticPlayer.Pulse(13.2, 0.4, 0.6f);
            player.Squat = SyntheticPlayer.Pulse(16.4, 0.4, 0.6f);
            var session = new Session(networks, player, NormalNoise, lanes: LaneStyle.Position);
            return (session, StartWithoutPractice(session, 20.5) && Reported(session, new[]
            {
                MotionGesture.Right, MotionGesture.Jump, MotionGesture.Left, MotionGesture.Left,
                MotionGesture.Crouch, MotionGesture.Right, MotionGesture.Right
            }));
        }

        private static (Session, bool) EachGesture(NetworkProcess networks, SyntheticPlayer player, float noise, bool marches = true)
        {
            if (marches)
            {
                player.March(3, 100, 120, 0.35f, 0.04f);
            }

            player.Lean = Sum(SyntheticPlayer.Pulse(9, 0.3, 0.6f), SyntheticPlayer.Pulse(10.5, 0.3, -0.6f));
            player.Hop = SyntheticPlayer.Jumps(0.5f, 12.5);
            player.Squat = SyntheticPlayer.Pulse(14.5, 0.4, 0.6f);
            var session = new Session(networks, player, noise);
            return (session, StartWithoutPractice(session, 17) && Reported(session, EachOnce));
        }

        private static (Session, bool) Marching(NetworkProcess networks, SyntheticPlayer stranger)
        {
            var player = new SyntheticPlayer();
            player.March(3, 100, 130, 0.35f, 0.06f);
            var session = new Session(networks, player, NormalNoise)
            {
                Stranger = stranger,
                IsStrangerBehind = true
            };
            return (session, StartWithoutPractice(session, 45)
                && Reported(session, Array.Empty<MotionGesture>())
                && session.Seen.Flow.Stage == MotionStage.Running);
        }

        // Somebody walks past in front. The player only marches, and shows every gesture after that.
        private static (Session, bool) InFront(
            NetworkProcess networks, float scale, Func<double, double> walk, bool stops = true)
        {
            var player = new SyntheticPlayer();
            player.March(3, 100, 120, 0.35f, 0.04f);
            player.Lean = Sum(SyntheticPlayer.Pulse(23, 0.3, 0.6f), SyntheticPlayer.Pulse(24.5, 0.3, -0.6f));
            player.Hop = SyntheticPlayer.Jumps(0.5f, 26.5);
            player.Squat = SyntheticPlayer.Pulse(28.5, 0.4, 0.6f);
            var stranger = new SyntheticPlayer { Scale = scale, Walk = time => (float)walk(time) };
            if (scale < 1f)
            {
                // The feet of somebody small are still a little below those of the player.
                stranger.Hop = _ => (-0.9f, -0.9f);
            }

            var session = new Session(networks, player, NormalNoise) { Stranger = stranger };
            return (session, StartWithoutPractice(session, 30)
                && Performed(session, EachOnce)
                && session.Seen.Stages.Contains(MotionStage.Lost) == stops
                && session.Seen.Flow.Stage == MotionStage.Running);
        }

        private static (Session, bool) FeetCutOff(NetworkProcess networks)
        {
            var session = new Session(networks, new SyntheticPlayer { Hop = _ => (-0.55f, -0.55f) }, NormalNoise);
            session.Until(6);
            return (session, session.Seen.Flow.Search.Baseline == null
                && session.Seen.Flow.Search.Issue == CalibrationIssue.LegsNotVisible);
        }

        private static bool StartWithoutPractice(Session session, double end)
        {
            session.Until(4);
            session.Seen.Flow.EndPractice();
            session.Drawn.Flow.EndPractice();
            while (session.Now < 5.8 && !(session.Seen.Flow.CanStart && session.Drawn.Flow.CanStart))
            {
                session.Until(session.Now + (Session.FrameTime / 2));
            }

            bool started = Start(session);
            session.Until(end);
            return started;
        }

        private static bool Start(Session session)
        {
            session.Drawn.Flow.StartRun(session.Now);
            return session.Seen.Flow.StartRun(session.Now);
        }

        private static bool Performed(Session session, IEnumerable<MotionGesture> expected) =>
            session.Seen.Gestures.Select(entry => entry.Gesture).SequenceEqual(expected);

        private static bool Reported(Session session, IEnumerable<MotionGesture> expected) =>
            Performed(session, expected)
            && session.Seen.Paces.Count > 0
            && Math.Abs(session.Seen.Paces.Average() - session.Drawn.Paces.Average()) <= PaceTolerance;

        private static Func<double, float> Sum(params Func<double, float>[] parts) =>
            time => parts.Sum(part => part(time));

        private static Func<double, (float, float)> Raise(float reach, double hold, params double[] times)
        {
            Func<double, float> raise = Sum(
                times.Select(time => SyntheticPlayer.Pulse(time, hold, reach, 0.35)).ToArray());
            return time => (raise(time), raise(time));
        }

        private static string Describe(List<(MotionGesture Gesture, double Time)> gestures) =>
            string.Join(", ", gestures.Select(entry => $"{entry.Gesture} {entry.Time:0.00}"));
    }
}
