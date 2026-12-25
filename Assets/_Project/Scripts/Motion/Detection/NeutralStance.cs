using System;

namespace MoveRush.Motion.Detection
{
    /// <summary>
    /// Finds the neutral stance: upright, at the usual height and not too far from the middle.
    /// Whoever stands still is recognised quickly. Whoever keeps jogging is judged by the average of
    /// a second, because single poses are then never close to the calibrated ones.
    /// </summary>
    public sealed class NeutralStance
    {
        private const float Height = 0.12f;
        private const float Lean = 0.16f;
        private const float StillRadius = 0.15f;

        // How much further than the average a single pose may be.
        private const float Swing = 2.5f;

        private readonly MotionSettings settings;
        private double waitingSince;
        private double stillSince;
        private float stillSide;
        private double averageSince;
        private float firstSide;
        private float sideSum;
        private float leanSum;
        private float riseSum;
        private int poses;

        /// <summary>Creates the detector.</summary>
        /// <param name="settings">Thresholds.</param>
        public NeutralStance(MotionSettings settings)
        {
            this.settings = settings;
            Reset();
        }

        /// <summary>True between the first pose and the next reset.</summary>
        public bool IsWaiting => !double.IsNaN(waitingSince);

        /// <summary>True when the player did not find the stance for a long time.</summary>
        public bool IsOverdue { get; private set; }

        /// <summary>Where the player stands, in torso lengths from the current middle.</summary>
        public float Side { get; private set; }

        /// <summary>Starts from the beginning.</summary>
        public void Reset()
        {
            waitingSince = double.NaN;
            stillSince = double.NaN;
            averageSince = double.NaN;
            IsOverdue = false;
        }

        /// <summary>Adds a pose.</summary>
        /// <param name="body">Signals of the pose.</param>
        /// <param name="offset">Current middle, in torso lengths from the calibrated one.</param>
        /// <param name="time">Time of the pose.</param>
        /// <returns>True when the player stands neutral.</returns>
        public bool Add(in BodySignals body, float offset, double time)
        {
            if (!IsWaiting)
            {
                waitingSince = time;
            }

            bool upright = IsUpright(body.Side + offset, body.Lean, body.Rise);
            if (IsStill(body.Side, upright, time) || IsJogging(body, offset, time))
            {
                return true;
            }

            IsOverdue = !upright && time - waitingSince >= settings.neutralPatience;
            return false;
        }

        private bool IsUpright(float side, float lean, float rise)
        {
            return Math.Abs(lean) <= Lean && Math.Abs(rise) <= Height && Math.Abs(side) <= settings.driftLimit;
        }

        private bool IsStill(float side, bool upright, double time)
        {
            if (!upright)
            {
                stillSince = double.NaN;
                return false;
            }

            // Measured over the whole wait: the speed between two poses is mostly noise.
            if (double.IsNaN(stillSince) || Math.Abs(side - stillSide) > StillRadius)
            {
                stillSide = side;
                stillSince = time;
            }

            Side = side;
            return time - stillSince >= settings.neutralHold;
        }

        private bool IsJogging(in BodySignals body, float offset, double time)
        {
            bool near = Math.Abs(body.Lean) <= Lean * Swing && Math.Abs(body.Rise) <= Height * Swing;
            if (!near)
            {
                averageSince = double.NaN;
                return false;
            }

            if (double.IsNaN(averageSince) || Math.Abs(body.Side - firstSide) > settings.laneEnter)
            {
                StartAverage(body.Side, time);
            }

            sideSum += body.Side;
            leanSum += body.Lean;
            riseSum += body.Rise;
            poses++;
            if (time - averageSince < settings.neutralAverage)
            {
                return false;
            }

            Side = sideSum / poses;
            bool upright = IsUpright(Side + offset, leanSum / poses, riseSum / poses);
            averageSince = double.NaN;
            return upright;
        }

        private void StartAverage(float side, double time)
        {
            averageSince = time;
            firstSide = side;
            sideSum = 0f;
            leanSum = 0f;
            riseSum = 0f;
            poses = 0;
        }
    }
}
