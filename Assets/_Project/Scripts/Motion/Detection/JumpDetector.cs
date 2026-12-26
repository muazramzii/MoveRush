namespace MoveRush.Motion.Detection
{
    /// <summary>
    /// Reports a jump on the way up, once. Hips and both feet have to agree in two poses in a row:
    /// marching always keeps one foot down, standing up keeps both down, and a single wrong pose
    /// does not repeat itself.
    /// </summary>
    public sealed class JumpDetector
    {
        private const float SteadyRise = 0.1f;
        private const double SteadyTime = 0.08;
        private const double LongestFlight = 1.2;

        private readonly MotionSettings settings;
        private readonly float rise;
        private Phase phase;
        private double since;

        /// <summary>Creates the detector.</summary>
        /// <param name="settings">Thresholds.</param>
        /// <param name="sway">Natural vertical movement of the player.</param>
        public JumpDetector(MotionSettings settings, float sway)
        {
            this.settings = settings;
            rise = MotionSettings.AboveSway(settings.jumpRise, sway);
        }

        private enum Phase
        {
            Grounded,
            Leaving,
            Airborne,
            Landing
        }

        /// <summary>True while standing, marching or crouching: nothing of a jump is going on.</summary>
        public bool IsGrounded => phase == Phase.Grounded;

        /// <summary>Assumes that the player stands on the floor.</summary>
        public void Reset() => phase = Phase.Grounded;

        /// <summary>Evaluates one pose.</summary>
        /// <param name="body">Signals of the pose.</param>
        /// <param name="speed">Upward speed of the hips per second.</param>
        /// <param name="time">Time of the pose.</param>
        /// <returns>True in the one pose that confirms a jump.</returns>
        public bool Update(in BodySignals body, float speed, double time)
        {
            switch (phase)
            {
                case Phase.Grounded:
                    if (HasLeft(body) && speed >= settings.jumpSpeed)
                    {
                        Enter(Phase.Leaving, time);
                    }

                    return false;

                case Phase.Leaving:
                    if (HasLeft(body) && speed > 0f)
                    {
                        Enter(Phase.Airborne, time);
                        return true;
                    }

                    Enter(Phase.Grounded, time);
                    return false;

                case Phase.Airborne:
                    // After a step back the feet look higher for good. Then the hips show the landing.
                    // A flight that never ends means that the floor moved.
                    if (body.FeetRise < settings.jumpFeet / 2f || body.Rise < rise / 2f
                        || time - since > LongestFlight)
                    {
                        Enter(Phase.Landing, time);
                    }

                    return false;

                default:
                    bool steady = body.Rise > -SteadyRise && body.Rise < SteadyRise;
                    if (time - since >= (steady ? SteadyTime : settings.landing))
                    {
                        Enter(Phase.Grounded, time);
                    }

                    return false;
            }
        }

        private bool HasLeft(in BodySignals body) =>
            body.Rise >= rise && body.FeetRise >= settings.jumpFeet;

        private void Enter(Phase next, double time)
        {
            phase = next;
            since = time;
        }
    }
}
