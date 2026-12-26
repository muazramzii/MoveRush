using System;
using MoveRush.Motion.Detection;

namespace MoveRush.Motion
{
    /// <summary>
    /// Turns a stream of poses into at most one gesture per pose and a continuous pace. It decides
    /// which detector may speak: a landing is no crouch, and nothing is reported before the player
    /// stands in their calibrated stance.
    /// </summary>
    public sealed class MotionInterpreter
    {
        private const float NeutralHeight = 0.12f;

        private readonly MotionSettings settings;
        private readonly BodyBaseline baseline;
        private readonly TrackingMonitor tracking;
        private readonly NeutralStance neutral;
        private readonly LaneDetector lanes;
        private readonly ZoneDetector zones;
        private readonly JumpDetector jumps;
        private readonly HandsDetector hands;
        private readonly CrouchDetector crouches;
        private readonly MarchDetector march;
        private readonly OneEuroFilter side;
        private readonly OneEuroFilter lean;
        private readonly OneEuroFilter rise;
        private readonly OneEuroFilter shoulderRise;
        private readonly OneEuroFilter feetRise;
        private readonly OneEuroFilter legLead;

        private double lastPose = double.NegativeInfinity;
        private double lastBody = double.NegativeInfinity;
        private double lastLegs = double.NegativeInfinity;
        private float sideShift;
        private float heightShift;
        private LaneStyle laneStyle;

        /// <summary>Creates an interpreter for one calibrated player.</summary>
        /// <param name="settings">Thresholds.</param>
        /// <param name="baseline">Result of the calibration.</param>
        public MotionInterpreter(MotionSettings settings, BodyBaseline baseline)
        {
            this.settings = settings;
            this.baseline = baseline;
            tracking = new TrackingMonitor(settings);
            neutral = new NeutralStance(settings);
            lanes = new LaneDetector(settings, baseline.SideSway);
            zones = new ZoneDetector(settings, baseline.SideSway);
            jumps = new JumpDetector(settings, baseline.HeightSway);
            hands = new HandsDetector(settings);
            crouches = new CrouchDetector(settings, baseline.HeightSway);
            march = new MarchDetector(settings, baseline.LegSway);
            side = NewFilter();
            lean = NewFilter();
            rise = NewFilter();
            shoulderRise = NewFilter();
            feetRise = NewFilter();
            legLead = NewFilter();
        }

        /// <summary>How the player asks for a jump.</summary>
        public JumpStyle Jump { get; set; }

        /// <summary>
        /// How the player asks for a lane. A change waits for the neutral stance, because a player who
        /// stands beside the middle does not lean. Without room for the lanes it needs a new calibration.
        /// </summary>
        public LaneStyle Lanes
        {
            get => laneStyle;
            set
            {
                if (value != laneStyle)
                {
                    laneStyle = value;
                    NeedsCalibration |= IsPlaced && !ZoneDetector.Fits(baseline.SideRoom, settings);
                    Rearm();
                }
            }
        }

        /// <summary>Lane of the runner from minus one to one. Only needed when the position decides.</summary>
        public int RunnerLane { get; set; }

        /// <summary>Side of the player: minus one is left, zero the middle and one right.</summary>
        public int Side => IsPlaced ? zones.Zone : lanes.Side;

        /// <summary>How far the camera can be trusted.</summary>
        public TrackingState Tracking => tracking.State;

        /// <summary>True while gestures are reported.</summary>
        public bool IsReady { get; private set; }

        /// <summary>True when the player no longer stands where the calibration found them.</summary>
        public bool NeedsCalibration { get; private set; }

        /// <summary>True while the player stays low.</summary>
        public bool IsCrouching => crouches.IsHeld;

        /// <summary>True while the player marches.</summary>
        public bool IsMarching => march.IsActive;

        /// <summary>Pace of the marching from 0 to 1.</summary>
        public float Pace => march.Pace;

        /// <summary>Measured steps per minute, or zero.</summary>
        public float StepsPerMinute => march.StepsPerMinute;

        private bool IsPlaced => laneStyle == LaneStyle.Position;

        /// <summary>
        /// Forgets every movement in progress and waits for the neutral stance again. Call it when
        /// a run starts or resumes, so that nothing done during a pause arrives late.
        /// </summary>
        public void Rearm()
        {
            IsReady = false;
            neutral.Reset();
            lanes.Reset();
            jumps.Reset();
            hands.Reset();
            crouches.Reset();
            march.Reset();
            ResetFilters();
        }

        /// <summary>Evaluates a pose.</summary>
        /// <param name="frame">Pose with the time of its camera picture.</param>
        /// <param name="now">Current time of the same clock.</param>
        /// <returns>The gesture that this pose confirmed, or none.</returns>
        public MotionGesture Process(PoseFrame frame, double now)
        {
            if (frame.Time <= lastPose || now - frame.Time > settings.oldestPose)
            {
                Advance(now);
                return MotionGesture.None;
            }

            float seconds = Elapsed(lastPose, frame.Time);
            lastPose = frame.Time;
            tracking.Update(frame);
            if (tracking.State == TrackingState.Lost)
            {
                Lose();
                return MotionGesture.None;
            }

            if (!tracking.TorsoVisible)
            {
                crouches.Interrupt();
                march.Advance(frame.Time, seconds);
                return MotionGesture.None;
            }

            return Interpret(frame, seconds);
        }

        /// <summary>Call it regularly while no pose arrives, so that a dead camera is noticed.</summary>
        /// <param name="now">Current time.</param>
        public void Advance(double now)
        {
            tracking.Advance(now);
            if (tracking.State == TrackingState.Lost)
            {
                Lose();
            }
        }

        private MotionGesture Interpret(PoseFrame frame, float seconds)
        {
            BodySignals raw = BodySignals.Compare(
                BodyPosture.Of(frame), baseline.Posture, sideShift, heightShift);
            float bodySeconds = Elapsed(lastBody, frame.Time);
            lastBody = frame.Time;
            bool legs = tracking.LegsVisible;
            var body = new BodySignals(
                side.Add(raw.Side, bodySeconds),
                lean.Add(raw.Lean, bodySeconds),
                rise.Add(raw.Rise, bodySeconds),
                shoulderRise.Add(raw.ShoulderRise, bodySeconds),
                legs ? feetRise.Add(raw.FeetRise, Elapsed(lastLegs, frame.Time)) : 0f,
                legs ? legLead.Add(raw.LegLead, Elapsed(lastLegs, frame.Time)) : 0f);
            if (legs)
            {
                lastLegs = frame.Time;
            }

            if (!IsReady)
            {
                WaitForNeutral(body, frame.Time);
                return MotionGesture.None;
            }

            crouches.Release(body);
            if (crouches.IsHeld)
            {
                march.Hold(frame.Time);
            }

            // Somebody who jumps off with one foot higher than the other makes no step. The speed of the
            // hips shows that. The height of the feet does not, because it changes with the distance.
            bool jumped = HasJumped(frame, body, legs);
            if (legs && jumps.IsGrounded && rise.Speed < settings.jumpSpeed)
            {
                march.Update(body.LegLead, body.Lean, frame.Time, seconds);
            }
            else
            {
                march.Advance(frame.Time, seconds);
            }

            if (jumped)
            {
                crouches.Interrupt();
                march.Bridge(frame.Time);
                return MotionGesture.Jump;
            }

            if (!jumps.IsGrounded || !legs)
            {
                crouches.Interrupt();
            }
            else if (crouches.Update(body, frame.Time))
            {
                march.Bridge(frame.Time);
                return MotionGesture.Crouch;
            }

            MotionGesture lane = IsPlaced
                ? zones.Update(PlaceOf(body), RunnerLane, frame.Time)
                : lanes.Update(body.Side, frame.Time);
            FollowDrift(body, bodySeconds);
            return lane;
        }

        // Both ways are always followed: a hop that does not count still ends with a landing, and
        // hands that are already up when their turn comes have to go down first.
        private bool HasJumped(PoseFrame frame, in BodySignals body, bool legs)
        {
            bool raised = hands.Update(frame, baseline.Posture.Torso);
            bool hopped = legs && !crouches.IsHeld && jumps.Update(body, rise.Speed, frame.Time);
            return Jump == JumpStyle.Hop ? hopped : raised && !crouches.IsHeld;
        }

        // Leaning moves the shoulders, so the hips show the place.
        private static float PlaceOf(in BodySignals body) => body.Side - body.Lean;

        // Nobody finds the exact spot of the calibration again. The place where the player stands
        // neutral becomes the new middle. Lanes on the floor stay where they are.
        private void WaitForNeutral(in BodySignals body, double time)
        {
            float torso = baseline.Posture.Torso;
            if (IsPlaced)
            {
                zones.Locate(PlaceOf(body));
                IsReady = neutral.Add(body, -zones.Zone * settings.zoneWidth, time);
                NeedsCalibration |= neutral.IsOverdue;
                return;
            }

            if (neutral.Add(body, sideShift / torso, time))
            {
                sideShift += neutral.Side * torso;
                side.Reset();
                IsReady = true;
            }

            NeedsCalibration |= neutral.IsOverdue;
        }

        // People wander while they march. The middle follows slowly, but only while the body stands
        // upright in the middle, so that a held lean or crouch never becomes the new normal.
        private void FollowDrift(in BodySignals body, float seconds)
        {
            bool upright = jumps.IsGrounded && !crouches.IsHeld && Math.Abs(body.Rise) < NeutralHeight;
            float bent = IsPlaced ? body.Lean : body.Side;
            if (!upright || !lanes.IsNeutral || Math.Abs(bent) > settings.laneExit)
            {
                return;
            }

            float torso = baseline.Posture.Torso;
            float share = Math.Min(1f, seconds / settings.driftTime);
            sideShift += IsPlaced ? 0f : body.Side * torso * share;
            heightShift += body.Rise * torso * share;
            float limit = settings.driftLimit * torso;
            NeedsCalibration |= Math.Abs(sideShift) > limit || Math.Abs(heightShift) > limit;
        }

        private void Lose()
        {
            if (IsReady || neutral.IsWaiting)
            {
                Rearm();
            }
        }

        private void ResetFilters()
        {
            side.Reset();
            lean.Reset();
            rise.Reset();
            shoulderRise.Reset();
            feetRise.Reset();
            legLead.Reset();
        }

        private OneEuroFilter NewFilter() =>
            new OneEuroFilter(settings.restCutoff, settings.speedCutoff);

        private static float Elapsed(double from, double to) =>
            double.IsNegativeInfinity(from) ? 0f : (float)(to - from);
    }
}
