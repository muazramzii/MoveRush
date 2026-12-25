namespace MoveRush.Motion.Detection
{
    /// <summary>
    /// Reports a crouch once, when hips and shoulders went down and stayed there for a moment.
    /// Bowing moves only the shoulders, and the short bend before a jump is over too soon.
    /// </summary>
    public sealed class CrouchDetector
    {
        private const float ShoulderShare = 0.6f;

        private readonly MotionSettings settings;
        private readonly float enter;
        private double lowSince;

        /// <summary>Creates the detector.</summary>
        /// <param name="settings">Thresholds.</param>
        /// <param name="sway">Natural vertical movement of the player.</param>
        public CrouchDetector(MotionSettings settings, float sway)
        {
            this.settings = settings;
            enter = MotionSettings.AboveSway(settings.crouchEnter, sway);
            Reset();
        }

        /// <summary>True from the crouch until the player stands again.</summary>
        public bool IsHeld { get; private set; }

        /// <summary>Assumes that the player stands.</summary>
        public void Reset()
        {
            IsHeld = false;
            Interrupt();
        }

        /// <summary>Forgets a crouch that was about to start, because the legs are busy landing.</summary>
        public void Interrupt() => lowSince = double.NaN;

        /// <summary>Evaluates one pose.</summary>
        /// <param name="body">Signals of the pose.</param>
        /// <param name="time">Time of the pose.</param>
        /// <returns>True in the one pose that confirms a crouch.</returns>
        public bool Update(in BodySignals body, double time)
        {
            if (IsHeld)
            {
                IsHeld = -body.Rise > settings.crouchExit;
                Interrupt();
                return false;
            }

            if (-body.Rise < enter || -body.ShoulderRise < enter * ShoulderShare)
            {
                Interrupt();
                return false;
            }

            if (double.IsNaN(lowSince))
            {
                lowSince = time;
            }

            IsHeld = time - lowSince >= settings.crouchHold;
            return IsHeld;
        }
    }
}
