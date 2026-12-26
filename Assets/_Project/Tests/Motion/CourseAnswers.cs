using System;
using System.Collections.Generic;
using System.Linq;
using MoveRush.Motion;
using MoveRush.Simulation.CoinSprint;

namespace MoveRush.Tests.Motion
{
    /// <summary>Moves a drawn player the way a careful person would who follows the safe route.</summary>
    internal sealed class CourseAnswers
    {
        // Seconds before a row at which the body starts to move.
        private const double LaneLead = 1.15;
        private const double ActionLead = 0.75;

        private readonly SyntheticPlayer player;
        private readonly CoinSprintCourse course;
        private readonly JumpStyle style;
        private readonly List<Func<double, float>> leans = new List<Func<double, float>>();
        private readonly List<Func<double, float>> squats = new List<Func<double, float>>();
        private readonly List<Func<double, float>> raises = new List<Func<double, float>>();
        private readonly List<Func<double, (float Hips, float Feet)>> hops =
            new List<Func<double, (float Hips, float Feet)>>();

        private int laneRow;
        private int actionRow;
        private int lane = CoinSprintRules.StartLane;

        public CourseAnswers(SyntheticPlayer player, CoinSprintCourse course, JumpStyle style)
        {
            this.player = player;
            this.course = course;
            this.style = style;
            player.Lean = time => leans.Sum(lean => lean(time));
            player.Squat = time => squats.Sum(squat => squat(time));
            player.Hop = time => (hops.Sum(hop => hop(time).Hips), hops.Sum(hop => hop(time).Feet));
            player.Arms = time =>
            {
                float raised = raises.Sum(raise => raise(time));
                return (raised, raised);
            };
        }

        /// <summary>Movements so far, in order.</summary>
        public List<MotionGesture> Given { get; } = new List<MotionGesture>();

        public void Follow(double now, CoinSprintRun run)
        {
            if (Until(laneRow, run) <= LaneLead)
            {
                int wanted = course.Rows[laneRow++].GuideLane;
                if (wanted != lane)
                {
                    leans.Add(SyntheticPlayer.Pulse(now, 0.12, wanted > lane ? 0.6f : -0.6f));
                    Given.Add(wanted > lane ? MotionGesture.Right : MotionGesture.Left);
                    lane = wanted;
                }
            }

            if (Until(actionRow, run) <= ActionLead)
            {
                CourseRow row = course.Rows[actionRow++];
                Answer(row.Hazards[row.GuideLane], now);
            }
        }

        private void Answer(HazardKind hazard, double now)
        {
            if (hazard == HazardKind.High)
            {
                player.Stand(now, now + 1.1);
                squats.Add(SyntheticPlayer.Pulse(now + 0.1, 0.6, 0.6f));
                Given.Add(MotionGesture.Crouch);
            }
            else if (hazard == HazardKind.Low && style == JumpStyle.Hop)
            {
                player.Stand(now, now + 1.0);
                hops.Add(SyntheticPlayer.Jump(now + 0.36, 0.4f));
                Given.Add(MotionGesture.Jump);
            }
            else if (hazard == HazardKind.Low)
            {
                raises.Add(SyntheticPlayer.Pulse(now + 0.25, 0.1, 0.75f, 0.25));
                Given.Add(MotionGesture.Jump);
            }
        }

        private double Until(int row, CoinSprintRun run) => row >= course.Rows.Count
            ? double.PositiveInfinity
            : (course.Rows[row].DistanceMm - run.DistanceMm)
              / (double)(CoinSprintRules.SpeedAt(run.DistanceMm) * CoinSprintRules.TickRate);
    }
}
