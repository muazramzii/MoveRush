using System;

namespace MoveRush.Motion.Detection
{
    /// <summary>
    /// Turns marching on the spot into a pace. Only steps that change legs count, so shaking one
    /// leg or bouncing on both does nothing. The first step already gives a pace; the rhythm of the
    /// following ones refines it. Nobody steps during a jump or a crouch, so those are bridged.
    /// </summary>
    public sealed class MarchDetector
    {
        private const float RhythmMemory = 0.4f;

        // Small steps are worth counting, so only errors of the pose model raise the threshold.
        private const float HighestLead = 2f;

        private readonly MotionSettings settings;
        private readonly float lead;
        private int leadingLeg;
        private double lastChange;
        private double lastLifted;
        private double lastStep;
        private float interval;
        private bool isBridged;

        /// <summary>Creates the detector.</summary>
        /// <param name="settings">Thresholds.</param>
        /// <param name="sway">Natural difference between the legs from the calibration.</param>
        public MarchDetector(MotionSettings settings, float sway)
        {
            this.settings = settings;
            lead = MotionSettings.AboveSway(settings.stepLead, sway, HighestLead);
            Reset();
        }

        /// <summary>True while the player marches.</summary>
        public bool IsActive { get; private set; }

        /// <summary>Smoothed pace from 0 to 1.</summary>
        public float Pace { get; private set; }

        /// <summary>Measured rhythm, or zero before two steps.</summary>
        public float StepsPerMinute => IsActive && interval > 0f ? 60f / interval : 0f;

        /// <summary>Assumes that the player stands still.</summary>
        public void Reset()
        {
            leadingLeg = 0;
            lastChange = double.NegativeInfinity;
            lastLifted = double.NegativeInfinity;
            lastStep = double.NegativeInfinity;
            IsActive = false;
            Pace = 0f;
        }

        /// <summary>Evaluates one pose.</summary>
        /// <param name="legLead">How much higher the left leg is than the right one.</param>
        /// <param name="lean">How far the shoulders are beside the hips.</param>
        /// <param name="time">Time of the pose.</param>
        /// <param name="seconds">Time since the previous pose.</param>
        public void Update(float legLead, float lean, double time, float seconds)
        {
            float needed = lead + (settings.leanLead * Math.Abs(lean));
            int leg = legLead >= needed ? 1 : legLead <= -needed ? -1 : 0;
            if (leg != 0)
            {
                lastLifted = time;
            }
            else if (isBridged || time - lastLifted >= settings.standingStill)
            {
                // After a real pause or a landing either leg may start again.
                leadingLeg = 0;
            }

            if (leg != 0 && leg != leadingLeg)
            {
                leadingLeg = leg;
                double sinceChange = time - lastChange;
                lastChange = time;
                if (sinceChange >= settings.shortestStep)
                {
                    Step(time);
                }
            }

            Advance(time, seconds);
        }

        /// <summary>
        /// Keeps the pace while the player jumps or crouches. That works once until the next step, and
        /// never for somebody who was not marching.
        /// </summary>
        /// <param name="time">Time of the pose that confirmed the movement.</param>
        public void Bridge(double time)
        {
            if (!isBridged && time - lastStep <= settings.longestStep)
            {
                isBridged = true;
                IsActive = true;
                lastStep = time;
            }
        }

        /// <summary>
        /// Keeps a runner going who was bridged into a crouch. Stopping under a gate because the
        /// player stays low would punish exactly what the gate asks for.
        /// </summary>
        /// <param name="time">Time of the pose in seconds.</param>
        public void Hold(double time)
        {
            if (isBridged && IsActive)
            {
                lastStep = time;
            }
        }

        /// <summary>Lets the pace run out while the legs cannot be seen.</summary>
        /// <param name="time">Current time.</param>
        /// <param name="seconds">Time since the previous call.</param>
        public void Advance(double time, float seconds)
        {
            IsActive &= time - lastStep <= Patience();
            float target = IsActive ? TargetPace() : 0f;
            Pace = target > Pace
                ? Math.Min(target, Pace + (settings.paceGain * seconds))
                : Math.Max(target, Pace - (settings.paceLoss * seconds));
        }

        private void Step(double time)
        {
            if (!IsActive)
            {
                interval = 0f;
            }
            else if (!isBridged)
            {
                float latest = (float)(time - lastStep);
                interval = interval > 0f ? interval + (RhythmMemory * (latest - interval)) : latest;
            }

            IsActive = true;
            isBridged = false;
            lastStep = time;
        }

        // Someone who marches quickly and stops is noticed sooner than someone who marches slowly.
        private float Patience()
        {
            if (isBridged)
            {
                return settings.longestPause;
            }

            return interval > 0f
                ? Math.Min(settings.longestStep, Math.Max(interval * 1.8f, settings.longestStep / 2f))
                : settings.longestStep;
        }

        private float TargetPace()
        {
            float range = settings.fullCadence - settings.easyCadence;
            float share = (StepsPerMinute - settings.easyCadence) / range;
            share = Math.Min(1f, Math.Max(0f, share));
            return settings.firstStepPace + (share * (1f - settings.firstStepPace));
        }
    }
}
