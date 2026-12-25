using System;
using System.Collections.Generic;

namespace MoveRush.Motion
{
    /// <summary>
    /// Learns how a player stands. It only finishes after enough good poses over enough time, and
    /// starts again when the player moves: a wrong baseline would spoil the whole run.
    /// </summary>
    public sealed class Calibrator
    {
        private const double Duration = 2.0;
        private const int LeastSamples = 24;
        private const double LongestGap = 0.3;
        private const float Tallest = 0.78f;
        private const float Shortest = 0.35f;
        private const float WidestOffset = 0.3f;
        private const float NarrowestShoulders = 0.35f;
        private const float StillRadius = 0.15f;

        // Scales the median deviation to a standard deviation for normally spread values.
        private const float DeviationScale = 1.4826f;

        private readonly MotionSettings settings;
        private readonly List<BodyPosture> samples = new List<BodyPosture>(256);
        private readonly List<float> scratch = new List<float>(256);
        private double startedAt;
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
            if (samples.Count > 0 && !gap && HasMoved(posture))
            {
                Issue = CalibrationIssue.Moving;
                Discard();
            }
            else if (gap)
            {
                Discard();
            }

            if (samples.Count == 0)
            {
                startedAt = frame.Time;
            }

            lastAt = frame.Time;
            samples.Add(posture);
            double seconds = frame.Time - startedAt;
            Progress = (float)Math.Min(
                1.0, Math.Min(seconds / Duration, (double)samples.Count / LeastSamples));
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

            if (!TrackingMonitor.CanSeeLegs(frame, settings))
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

            float width = frame[BodyPoint.RightShoulder].X - frame[BodyPoint.LeftShoulder].X;
            if (width < -NarrowestShoulders * posture.Torso)
            {
                return CalibrationIssue.SidesSwapped;
            }

            return width < NarrowestShoulders * posture.Torso
                ? CalibrationIssue.TurnedAway
                : CalibrationIssue.None;
        }

        private bool HasMoved(in BodyPosture posture)
        {
            BodyPosture first = samples[0];
            float radius = StillRadius * first.Torso;
            return Math.Abs(posture.HipX - first.HipX) > radius
                || Math.Abs(posture.HipY - first.HipY) > radius
                || Math.Abs(posture.ShoulderX - first.ShoulderX) > radius
                || Math.Abs(posture.LeftFoot - first.LeftFoot) > radius
                || Math.Abs(posture.RightFoot - first.RightFoot) > radius;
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

            float scale = DeviationScale / posture.Torso;
            Baseline = new BodyBaseline(
                posture,
                Median(sample => Math.Abs(sample.ShoulderX - shoulderX)) * scale,
                Median(sample => Math.Abs(sample.HipY - hipY)) * scale);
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
