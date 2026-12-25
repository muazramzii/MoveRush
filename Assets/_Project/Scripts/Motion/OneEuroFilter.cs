using System;

namespace MoveRush.Motion
{
    /// <summary>
    /// Low-pass filter that smooths strongly while a value rests and gives way when it moves
    /// (Casiez, Roussel and Vogel, "1 Euro Filter", CHI 2012). One light filter instead of a chain
    /// of slow ones keeps the delay of quick gestures small.
    /// </summary>
    public sealed class OneEuroFilter
    {
        private readonly float restCutoff;
        private readonly float speedCutoff;
        private bool started;

        /// <summary>Creates a filter.</summary>
        /// <param name="restCutoff">Cutoff at rest, in hertz.</param>
        /// <param name="speedCutoff">Added cutoff per unit of speed.</param>
        public OneEuroFilter(float restCutoff, float speedCutoff)
        {
            this.restCutoff = restCutoff;
            this.speedCutoff = speedCutoff;
        }

        /// <summary>Latest smoothed value.</summary>
        public float Value { get; private set; }

        /// <summary>Latest smoothed change per second.</summary>
        public float Speed { get; private set; }

        /// <summary>Forgets everything.</summary>
        public void Reset()
        {
            started = false;
            Value = 0f;
            Speed = 0f;
        }

        /// <summary>Adds a measurement.</summary>
        /// <param name="measured">New raw value.</param>
        /// <param name="seconds">Time since the previous one. It may differ on every call.</param>
        /// <returns>The smoothed value.</returns>
        public float Add(float measured, float seconds)
        {
            if (!started || seconds <= 0f)
            {
                started = true;
                Value = measured;
                Speed = 0f;
                return Value;
            }

            float speed = (measured - Value) / seconds;
            Speed += Weight(restCutoff, seconds) * (speed - Speed);
            float cutoff = restCutoff + (speedCutoff * Math.Abs(Speed));
            Value += Weight(cutoff, seconds) * (measured - Value);
            return Value;
        }

        private static float Weight(float cutoff, float seconds)
        {
            float ratio = 2f * (float)Math.PI * cutoff * seconds;
            return ratio / (ratio + 1f);
        }
    }
}
