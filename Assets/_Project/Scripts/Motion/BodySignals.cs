using System;

namespace MoveRush.Motion
{
    /// <summary>
    /// A posture compared with the player's own baseline, in torso lengths. Because the unit is the
    /// player's body, the same thresholds fit tall and short players near or far from the camera.
    /// </summary>
    public readonly struct BodySignals
    {
        /// <summary>Creates a set of signals.</summary>
        public BodySignals(
            float side, float lean, float rise, float shoulderRise, float feetRise, float legLead)
        {
            Side = side;
            Lean = lean;
            Rise = rise;
            ShoulderRise = shoulderRise;
            FeetRise = feetRise;
            LegLead = legLead;
        }

        /// <summary>
        /// How far the shoulders moved to the player's right. Leaning and stepping aside both move
        /// them, so one signal covers both ways of asking for a lane.
        /// </summary>
        public float Side { get; }

        /// <summary>
        /// How far the shoulders are beside the hips. Unlike <see cref="Side"/> it stays zero for
        /// someone who stands upright in another place.
        /// </summary>
        public float Lean { get; }

        /// <summary>How far the hips are above their normal height.</summary>
        public float Rise { get; }

        /// <summary>How far the shoulders are above their normal height.</summary>
        public float ShoulderRise { get; }

        /// <summary>
        /// Height of the lower foot above the floor. It stays near zero while marching, because one
        /// foot always stands, and rises only when both feet leave the floor.
        /// </summary>
        public float FeetRise { get; }

        /// <summary>
        /// How much higher the left leg is than the right one, measured from the hips, so that
        /// bouncing up and down cancels out.
        /// </summary>
        public float LegLead { get; }

        /// <summary>Compares a posture with a baseline.</summary>
        /// <param name="now">Current posture.</param>
        /// <param name="normal">Posture of the baseline.</param>
        /// <param name="sideShift">Slow sideways drift since the calibration, in picture heights.</param>
        /// <param name="heightShift">Slow vertical drift since then, in picture heights.</param>
        public static BodySignals Compare(
            in BodyPosture now, in BodyPosture normal, float sideShift, float heightShift)
        {
            float torso = normal.Torso;
            float left = now.LeftFoot - normal.LeftFoot;
            float right = now.RightFoot - normal.RightFoot;
            return new BodySignals(
                (now.ShoulderX - normal.ShoulderX - sideShift) / torso,
                (now.ShoulderX - now.HipX - (normal.ShoulderX - normal.HipX)) / torso,
                (now.HipY - normal.HipY - heightShift) / torso,
                (now.ShoulderY - normal.ShoulderY - heightShift) / torso,
                (Math.Min(left, right) - heightShift) / torso,
                (now.LeftLeg - normal.LeftLeg - (now.RightLeg - normal.RightLeg)) / torso);
        }
    }
}
