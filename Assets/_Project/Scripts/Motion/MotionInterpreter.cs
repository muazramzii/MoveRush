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
        private const float NeutralLean = 0.16f;
        private const float NeutralRadius = 0.15f;

        private readonly MotionSettings settings;
        private readonly BodyBaseline baseline;
        private readonly TrackingMonitor tracking;
        private readonly LaneDetector lanes;
        private readonly JumpDetector jumps;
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
        private double neutralSince = double.NaN;
        private double waitingSince = double.NaN;
        private float neutralSide;
        private float sideShift;
        private float heightShift;

        /// <summary>Creates an interpreter for one calibrated player.</summary>
        /// <param name="settings">Thresholds.</param>
        /// <param name="baseline">Result of the calibration.</param>
        public MotionInterpreter(MotionSettings settings, BodyBaseline baseline)
        {
            this.settings = settings;
            this.baseline = baseline;
            tracking = new TrackingMonitor(settings);
            lanes = new LaneDetector(settings, baseline.SideSway);
            jumps = new JumpDetector(settings, baseline.HeightSway);
            crouches = new CrouchDetector(settings, baseline.HeightSway);
            march = new MarchDetector(settings);
            side = NewFilter();
            lean = NewFilter();
            rise = NewFilter();
            shoulderRise = NewFilter();
            feetRise = NewFilter();
            legLead = NewFilter();
        }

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

        /// <summary>
        /// Forgets every movement in progress and waits for the neutral stance again. Call it when
        /// a run starts or resumes, so that nothing done during a pause arrives late.
        /// </summary>
        public void Rearm()
        {
            IsReady = false;
            neutralSince = double.NaN;
            waitingSince = double.NaN;
            lanes.Reset();
            jumps.Reset();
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

            if (legs)
            {
                march.Update(body.LegLead, frame.Time, seconds);
                if (!crouches.IsHeld && jumps.Update(body, rise.Speed, frame.Time))
                {
                    crouches.Interrupt();
                    return MotionGesture.Jump;
                }
            }
            else
            {
                march.Advance(frame.Time, seconds);
            }

            if (!jumps.IsGrounded || !legs)
            {
                crouches.Interrupt();
            }
            else if (crouches.Update(body, frame.Time))
            {
                return MotionGesture.Crouch;
            }

            MotionGesture lane = lanes.Update(body.Side, frame.Time);
            FollowDrift(body, bodySeconds);
            return lane;
        }

        // Standing upright and still is the neutral stance, not standing on the exact spot of the
        // calibration: nobody finds that again. The spot becomes the new middle.
        private void WaitForNeutral(in BodySignals body, double time)
        {
            if (double.IsNaN(waitingSince))
            {
                waitingSince = time;
            }

            float torso = baseline.Posture.Torso;
            bool standing = Math.Abs(body.Lean) <= NeutralLean
                && Math.Abs(body.Rise) <= NeutralHeight
                && Math.Abs(sideShift + (body.Side * torso)) <= settings.driftLimit * torso;
            if (!standing)
            {
                neutralSince = double.NaN;
                NeedsCalibration |= time - waitingSince >= settings.neutralPatience;
                return;
            }

            // Measured over the whole wait: the speed between two poses is mostly noise.
            if (double.IsNaN(neutralSince) || Math.Abs(body.Side - neutralSide) > NeutralRadius)
            {
                neutralSide = body.Side;
                neutralSince = time;
            }

            if (time - neutralSince >= settings.neutralHold)
            {
                sideShift += body.Side * torso;
                side.Reset();
                IsReady = true;
            }
        }

        // People wander while they march. The middle follows slowly, but only while the body stands
        // upright in the middle, so that a held lean or crouch never becomes the new normal.
        private void FollowDrift(in BodySignals body, float seconds)
        {
            bool upright = jumps.IsGrounded && !crouches.IsHeld && Math.Abs(body.Rise) < NeutralHeight;
            if (!upright || !lanes.IsNeutral || Math.Abs(body.Side) > settings.laneExit)
            {
                return;
            }

            float torso = baseline.Posture.Torso;
            float share = Math.Min(1f, seconds / settings.driftTime);
            sideShift += body.Side * torso * share;
            heightShift += body.Rise * torso * share;
            float limit = settings.driftLimit * torso;
            NeedsCalibration |= Math.Abs(sideShift) > limit || Math.Abs(heightShift) > limit;
        }

        private void Lose()
        {
            if (IsReady || !double.IsNaN(waitingSince))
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
