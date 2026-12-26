using System;

namespace MoveRush.Motion.Flow
{
    /// <summary>Finds the player and measures their stance, and says how far that is.</summary>
    public sealed class PlayerSearch
    {
        private readonly MotionSettings settings;
        private readonly Calibrator calibrator;
        private double lastPose = double.NegativeInfinity;
        private double goodSince = double.NaN;

        /// <summary>Starts without a player.</summary>
        /// <param name="settings">Thresholds and times.</param>
        public PlayerSearch(MotionSettings settings)
        {
            this.settings = settings;
            calibrator = new Calibrator(settings);
        }

        /// <summary>Searching, positioning or calibrating.</summary>
        public MotionStage Stage { get; private set; } = MotionStage.Searching;

        /// <summary>
        /// What the player has to change. It stays until the poses are good for a moment, so that the
        /// advice can be read.
        /// </summary>
        public CalibrationIssue Issue { get; private set; } = CalibrationIssue.BodyNotVisible;

        /// <summary>Share of the measurement that is done, from zero to one.</summary>
        public float Progress => calibrator.Progress;

        /// <summary>The measured stance, or null before the end.</summary>
        public BodyBaseline? Baseline => calibrator.IsComplete ? calibrator.Baseline : null;

        /// <summary>How the player will ask for a lane. Lanes on the floor need more room.</summary>
        public LaneStyle Lanes
        {
            get => calibrator.Lanes;
            set => calibrator.Lanes = value;
        }

        /// <summary>Starts from the beginning.</summary>
        public void Restart()
        {
            calibrator.Restart();
            goodSince = double.NaN;
            Issue = calibrator.Issue;
            Stage = MotionStage.Searching;
        }

        /// <summary>Adds a pose. The same picture a second time is not a new pose.</summary>
        /// <param name="frame">Pose of the player.</param>
        public void Add(PoseFrame frame)
        {
            if (frame.Time <= lastPose)
            {
                return;
            }

            lastPose = frame.Time;
            calibrator.Add(frame);
            Advise(frame.Time);
            Stage = Issue switch
            {
                CalibrationIssue.None => MotionStage.Calibrating,
                CalibrationIssue.BodyNotVisible => MotionStage.Searching,
                _ => MotionStage.Positioning
            };
        }

        /// <summary>Notices that no pose arrives any more.</summary>
        /// <param name="now">Current time.</param>
        public void Advance(double now)
        {
            bool started = Stage != MotionStage.Searching || Progress > 0f;
            if (started && now - lastPose >= settings.lostAfter)
            {
                Restart();
            }
        }

        private void Advise(double time)
        {
            if (calibrator.Issue == CalibrationIssue.None)
            {
                goodSince = double.IsNaN(goodSince) ? time : goodSince;
                if (time - goodSince >= settings.foundAfter)
                {
                    Issue = CalibrationIssue.None;
                }
            }
            else if (calibrator.Progress <= 0f)
            {
                // A single bad pose does not stop the measurement and needs no advice.
                goodSince = double.NaN;
                Issue = calibrator.Issue;
            }
        }
    }
}
