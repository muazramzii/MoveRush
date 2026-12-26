using System;

namespace MoveRush.Motion.Detection
{
    /// <summary>
    /// Divides the floor into three lanes and asks for the one in which the player stands. A border
    /// is wider for whoever comes than for whoever leaves, so nobody changes lanes by swaying on it.
    /// </summary>
    public sealed class ZoneDetector
    {
        // From the middle of the body to the end of a swinging arm, in torso lengths. With 0.7 the
        // networks missed steps of a player at the side, with 0.85 they did not.
        private const float Body = 0.8f;

        private readonly float enter;
        private readonly float exit;
        private readonly float rest;
        private double lastRequest = double.NegativeInfinity;

        /// <summary>Creates the detector.</summary>
        /// <param name="settings">Thresholds.</param>
        /// <param name="sway">Natural sideways movement of the player.</param>
        public ZoneDetector(MotionSettings settings, float sway)
        {
            enter = MotionSettings.AboveSway(settings.zoneEnter, sway);
            exit = settings.zoneExit;
            rest = settings.zoneRest;
        }

        /// <summary>Lane of the player: minus one is left, zero the middle and one right.</summary>
        public int Zone { get; private set; }

        /// <summary>Finds out whether a player in the lane at the side is still in the picture.</summary>
        /// <param name="room">Way from the middle lane to the side of the picture, in torso lengths.</param>
        /// <param name="settings">Thresholds.</param>
        public static bool Fits(float room, MotionSettings settings) => room >= settings.zoneWidth + Body;

        /// <summary>Finds the lane of the player without asking for it.</summary>
        /// <param name="place">Place of the hips beside the middle, positive to the right.</param>
        public void Locate(float place)
        {
            bool stays = Zone != 0 && place * Zone > exit;
            if (!stays)
            {
                Zone = Math.Abs(place) < enter ? 0 : Math.Sign(place);
            }
        }

        /// <summary>Evaluates one pose.</summary>
        /// <param name="place">Place of the hips beside the middle, positive to the right.</param>
        /// <param name="runner">Lane of the runner.</param>
        /// <param name="time">Time of the pose.</param>
        /// <returns>
        /// The next lane change on the way to the player. It is repeated until the runner is there,
        /// because a runner who stumbles ignores it.
        /// </returns>
        public MotionGesture Update(float place, int runner, double time)
        {
            Locate(place);
            if (Zone == runner || time - lastRequest < rest)
            {
                return MotionGesture.None;
            }

            lastRequest = time;
            return Zone > runner ? MotionGesture.Right : MotionGesture.Left;
        }
    }
}
