using System;

namespace MoveRush.Motion.Detection
{
    /// <summary>
    /// One lean or side step is one lane. Holding it asks for nothing more, and coming back to the
    /// middle is not a request for the other side.
    /// </summary>
    public sealed class LaneDetector
    {
        private readonly float enter;
        private readonly float exit;
        private readonly float rest;
        private double lastRequest;

        /// <summary>Creates the detector.</summary>
        /// <param name="settings">Thresholds.</param>
        /// <param name="sway">Natural sideways movement of the player.</param>
        public LaneDetector(MotionSettings settings, float sway)
        {
            enter = MotionSettings.AboveSway(settings.laneEnter, sway);
            exit = settings.laneExit;
            rest = settings.laneRest;
            Reset();
        }

        /// <summary>Side of the latest request until the body is back: minus one is left, one right.</summary>
        public int Side { get; private set; }

        /// <summary>True while the body is in the middle and ready for the next request.</summary>
        public bool IsNeutral => Side == 0;

        /// <summary>Starts again in the middle.</summary>
        public void Reset()
        {
            Side = 0;
            lastRequest = double.NegativeInfinity;
        }

        /// <summary>Evaluates one pose.</summary>
        /// <param name="side">Sideways position, positive to the player's right.</param>
        /// <param name="time">Time of the pose.</param>
        public MotionGesture Update(float side, double time)
        {
            if (!IsNeutral)
            {
                Side = Math.Abs(side) <= exit ? 0 : Side;
                return MotionGesture.None;
            }

            if (Math.Abs(side) < enter || time - lastRequest < rest)
            {
                return MotionGesture.None;
            }

            Side = Math.Sign(side);
            lastRequest = time;
            return Side > 0 ? MotionGesture.Right : MotionGesture.Left;
        }
    }
}
