using System;
using System.Collections.Generic;
using MoveRush.Motion.Detection;

namespace MoveRush.Motion
{
    /// <summary>
    /// Learns how a player stands. It only finishes after enough good poses over enough time, and
    /// starts again when the player moves: a wrong baseline would spoil the whole run.
    /// </summary>
    public sealed class Calibrator
    {
        private const double LongestGap = 0.3;
        private const float Tallest = 0.78f;
        private const float Shortest = 0.35f;
        private const float WidestOffset = 0.3f;
        private const float NarrowestShoulders = 0.35f;
        private const float StillRadius = 0.15f;
        private const int Group = 8;

        // Scales the median deviation to a standard deviation for normally spread values.
        private const float DeviationScale = 1.4826f;

        private readonly MotionSettings settings;
        private readonly List<BodyPosture> samples = new List<BodyPosture>(256);
        private readonly List<float> scratch = new List<float>(256);
        private double startedAt;
        private float halfWidth;
        private double lastAt = double.NegativeInfinity;

        /// <summary>Creates a calibration.</summary>
        /// <param name="settings">Thresholds.</param>
        public Calibrator(MotionSettings settings)
        {
            this.settings = settings;
        }

        /// <summary>What stops the calibration right now.</summary>
        public CalibrationIssue Issue { get; private set; } = CalibrationIssue.BodyNotVisible;

        /// <summary>Share of the needed measurements, from 0 to 1. It never moves on its own.</summary>
        public float Progress { get; private set; }

        /// <summary>True when <see cref="Baseline"/> can be used.</summary>
        public bool IsComplete { get; private set; }

        /// <summary>The result.</summary>
        public BodyBaseline Baseline { get; private set; }

        /// <summary>How the player will ask for a lane. Lanes on the floor need more room.</summary>
        public LaneStyle Lanes { get; set; }

        /// <summary>Starts from the beginning.</summary>
        public void Restart()
        {
            samples.Clear();
            Progress = 0f;
            IsComplete = false;
            Issue = CalibrationIssue.BodyNotVisible;
            lastAt = double.NegativeInfinity;
        }

        /// <summary>Adds a pose.</summary>
        /// <param name="frame">Pose of the player.</param>
        public void Add(PoseFrame frame)
        {
            if (IsComplete || frame.Time <= lastAt)
            {
                return;
            }

            Issue = Check(frame);
            bool gap = frame.Time - lastAt > LongestGap;
            if (Issue != CalibrationIssue.None)
            {
                // One bad pose is forgiven. The gap rule ends the attempt when they continue.
                if (gap)
                {
                    Discard();
                }

                return;
            }

            BodyPosture posture = BodyPosture.Of(frame);
            if (gap)
            {
                Discard();
            }

            if (samples.Count == 0)
            {
                startedAt = frame.Time;
            }

            lastAt = frame.Time;
            halfWidth = frame.HalfWidth;
            samples.Add(posture);
            if (HasMoved())
            {
                Issue = CalibrationIssue.Moving;
                Discard();
                return;
            }

            double seconds = frame.Time - startedAt;
            Progress = (float)Math.Min(
                1.0,
                Math.Min(
                    seconds / settings.calibrationTime,
                    (double)samples.Count / settings.calibrationPoses));
            if (Progress >= 1f)
            {
                Finish();
            }
        }

        private void Discard()
        {
            samples.Clear();
            Progress = 0f;
        }

        private CalibrationIssue Check(PoseFrame frame)
        {
            if (!TrackingMonitor.CanSeeTorso(frame, settings))
            {
                return CalibrationIssue.BodyNotVisible;
            }

            if (!TrackingMonitor.CanSeeLegs(frame, settings)
                || frame.Confidence(BodyPoint.LeftAnkle, BodyPoint.RightAnkle) < settings.calibrationFeet)
            {
                return CalibrationIssue.LegsNotVisible;
            }

            BodyPosture posture = BodyPosture.Of(frame);
            float height = posture.ShoulderY - Math.Min(posture.LeftFoot, posture.RightFoot);
            if (height > Tallest)
            {
                return CalibrationIssue.TooClose;
            }

            if (height < Shortest)
            {
                return CalibrationIssue.TooFar;
            }

            if (Math.Abs(posture.HipX) > WidestOffset)
            {
                return CalibrationIssue.OffCentre;
            }

            if (Lanes == LaneStyle.Position && !ZoneDetector.Fits(RoomBeside(posture, frame.HalfWidth), settings))
            {
                return ZoneDetector.Fits(frame.HalfWidth / posture.Torso, settings)
                    ? CalibrationIssue.OffCentre
                    : CalibrationIssue.TooClose;
            }

            float width = frame[BodyPoint.RightShoulder].X - frame[BodyPoint.LeftShoulder].X;
            if (width < -NarrowestShoulders * posture.Torso)
            {
                return CalibrationIssue.SidesSwapped;
            }

            return width < NarrowestShoulders * posture.Torso
                ? CalibrationIssue.TurnedAway
                : CalibrationIssue.None;
        }

        private static float RoomBeside(in BodyPosture posture, float halfWidth) =>
            (halfWidth - Math.Abs(posture.HipX)) / posture.Torso;

        // Compares the first few poses with the latest few. Single poses differ by the errors of the
        // model, and those would look like movement when the player is far away.
        private bool HasMoved()
        {
            if (samples.Count < Group * 2)
            {
                return false;
            }

            float radius = StillRadius * samples[0].Torso;
            return Shift(sample => sample.HipX) > radius
                || Shift(sample => sample.HipY) > radius
                || Shift(sample => sample.ShoulderX) > radius
                || Shift(sample => sample.LeftFoot) > radius
                || Shift(sample => sample.RightFoot) > radius;
        }

        private float Shift(Func<BodyPosture, float> measure)
        {
            float sum = 0f;
            for (int i = 0; i < Group; i++)
            {
                sum += measure(samples[samples.Count - 1 - i]) - measure(samples[i]);
            }

            return Math.Abs(sum / Group);
        }

        private void Finish()
        {
            float shoulderX = Median(sample => sample.ShoulderX);
            float hipY = Median(sample => sample.HipY);
            var posture = new BodyPosture(
                Median(sample => sample.HipX),
                hipY,
                shoulderX,
                Median(sample => sample.ShoulderY),
                Median(sample => sample.LeftLeg),
                Median(sample => sample.RightLeg),
                Median(sample => sample.LeftFoot),
                Median(sample => sample.RightFoot));

            float legLead = Median(sample => sample.LeftLeg - sample.RightLeg);
            float scale = DeviationScale / posture.Torso;
            Baseline = new BodyBaseline(
                posture,
                Median(sample => Math.Abs(sample.ShoulderX - shoulderX)) * scale,
                Median(sample => Math.Abs(sample.HipY - hipY)) * scale,
                Median(sample => Math.Abs(sample.LeftLeg - sample.RightLeg - legLead)) * scale,
                Median(sample => RoomBeside(sample, halfWidth)));
            IsComplete = true;
            // The single measurements are not needed any more and are not kept.
            samples.Clear();
            scratch.Clear();
        }

        // Medians ignore the few poses in which the model was wrong. Averages would not.
        private float Median(Func<BodyPosture, float> measure)
        {
            scratch.Clear();
            foreach (BodyPosture sample in samples)
            {
                scratch.Add(measure(sample));
            }

            scratch.Sort();
            int middle = scratch.Count / 2;
            return scratch.Count % 2 == 1
                ? scratch[middle]
                : (scratch[middle - 1] + scratch[middle]) / 2f;
        }
    }
}
