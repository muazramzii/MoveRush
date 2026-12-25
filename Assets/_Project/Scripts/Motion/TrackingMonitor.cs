namespace MoveRush.Motion
{
    /// <summary>
    /// Decides from the model's confidence how far the current pose can be trusted. A short gap is
    /// not a loss, and a single good pose is not a recovery.
    /// </summary>
    public sealed class TrackingMonitor
    {
        private readonly MotionSettings settings;
        private double lastSeen;
        private double seenSince;

        /// <summary>Creates the monitor.</summary>
        /// <param name="settings">Thresholds.</param>
        public TrackingMonitor(MotionSettings settings)
        {
            this.settings = settings;
            Reset();
        }

        /// <summary>Current judgement.</summary>
        public TrackingState State { get; private set; }

        /// <summary>True when shoulders and hips of the latest pose can be used.</summary>
        public bool TorsoVisible { get; private set; }

        /// <summary>True when knees and ankles of the latest pose can be used too.</summary>
        public bool LegsVisible { get; private set; }

        /// <summary>Starts without a player.</summary>
        public void Reset()
        {
            State = TrackingState.Lost;
            TorsoVisible = false;
            LegsVisible = false;
            lastSeen = double.NegativeInfinity;
            seenSince = double.NaN;
        }

        /// <summary>Judges a new pose.</summary>
        /// <param name="frame">Pose to judge.</param>
        public void Update(PoseFrame frame)
        {
            TorsoVisible = CanSeeTorso(frame, settings);
            LegsVisible = TorsoVisible && CanSeeLegs(frame, settings);
            if (!TorsoVisible)
            {
                seenSince = double.NaN;
                if (State != TrackingState.Lost)
                {
                    State = TrackingState.Limited;
                }

                Advance(frame.Time);
                return;
            }

            if (double.IsNaN(seenSince))
            {
                seenSince = frame.Time;
            }

            lastSeen = frame.Time;
            if (State != TrackingState.Lost || frame.Time - seenSince >= settings.foundAfter)
            {
                State = LegsVisible ? TrackingState.Good : TrackingState.Limited;
            }
        }

        /// <summary>Notices a missing player, also when no pose arrives any more.</summary>
        /// <param name="now">Current time.</param>
        public void Advance(double now)
        {
            if (now - lastSeen >= settings.lostAfter)
            {
                State = TrackingState.Lost;
                TorsoVisible = false;
                LegsVisible = false;
                seenSince = double.NaN;
            }
        }

        /// <summary>True when shoulders and hips are certain enough.</summary>
        /// <param name="frame">Pose to judge.</param>
        /// <param name="settings">Thresholds.</param>
        public static bool CanSeeTorso(PoseFrame frame, MotionSettings settings) =>
            frame.Confidence(BodyPoint.LeftShoulder, BodyPoint.RightShoulder) >= settings.torsoConfidence
            && frame.Confidence(BodyPoint.LeftHip, BodyPoint.RightHip) >= settings.torsoConfidence;

        /// <summary>True when knees and ankles are certain enough.</summary>
        /// <param name="frame">Pose to judge.</param>
        /// <param name="settings">Thresholds.</param>
        public static bool CanSeeLegs(PoseFrame frame, MotionSettings settings) =>
            frame.Confidence(BodyPoint.LeftKnee, BodyPoint.RightKnee) >= settings.legConfidence
            && frame.Confidence(BodyPoint.LeftAnkle, BodyPoint.RightAnkle) >= settings.legConfidence;
    }
}
