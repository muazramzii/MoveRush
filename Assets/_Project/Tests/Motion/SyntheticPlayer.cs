using System;
using System.Linq;
using MoveRush.Motion;

namespace MoveRush.Tests.Motion
{
    /// <summary>
    /// A drawn player in front of a drawn camera. It delivers picture coordinates like a pose model
    /// does, so tests cover the conversion as well. Passing them shows that the rules work as
    /// intended, not how well real people are recognised.
    /// </summary>
    internal sealed class SyntheticPlayer
    {
        public const float Torso = 0.25f;

        // Gravity in torso lengths per second squared, for a torso of half a metre.
        private const double Gravity = 19.6;
        private const float HipHeight = 0.02f;
        private const float KneeHeight = -0.19f;
        private const float FootHeight = -0.4f;

        // From the shoulder to the wrist, in torso lengths.
        private const float Arm = 1.08f;

        private readonly Random random;
        private double firstStep;
        private double stepTime;

        public SyntheticPlayer(int seed = 1234)
        {
            random = new Random(seed);
        }

        public Func<double, float> Lean { get; set; } = _ => 0f;

        public Func<double, float> Walk { get; set; } = _ => 0f;

        public Func<double, float> Squat { get; set; } = _ => 0f;

        public Func<double, float> Bow { get; set; } = _ => 0f;

        public Func<double, (float Hips, float Feet)> Hop { get; set; } = _ => (0f, 0f);

        public Func<double, (float Left, float Right)> Legs { get; set; } = _ => (0f, 0f);

        /// <summary>How far each arm is raised: 0 hangs down, 0.5 is level, 1 points straight up.</summary>
        public Func<double, (float Left, float Right)> Arms { get; set; } = _ => (0f, 0f);

        /// <summary>1 raises the arms sideways, 0 in front of the body.</summary>
        public float ArmsAside { get; set; } = 1f;

        public Func<double, float> Bounce { get; set; } = _ => 0f;

        /// <summary>Share of the bounce that lifts both feet. Zero is marching, not jogging.</summary>
        public float BounceOffTheFloor { get; set; } = 0.4f;

        public Func<double, bool> Hidden { get; set; } = _ => false;

        public Func<double, bool> LegsHidden { get; set; } = _ => false;

        public Func<double, bool> HandsHidden { get; set; } = _ => false;

        /// <summary>How sure the pose model is about knees and ankles.</summary>
        public float LegConfidence { get; set; } = 0.9f;

        /// <summary>Error of each point as a share of the picture height.</summary>
        public float Noise { get; set; } = 0.003f;

        public float Scale { get; set; } = 1f;

        public float Facing { get; set; } = 1f;

        public bool PictureMirrored { get; set; }

        public bool CameraOnItsSide { get; set; }

        public CameraView View => CameraOnItsSide
            ? new CameraView(1280, 720, 90, PictureMirrored)
            : new CameraView(1280, 720, 0, PictureMirrored);

        /// <summary>Smooth movement to an amount and back.</summary>
        public static Func<double, float> Pulse(double start, double hold, float amount, double ramp = 0.2) =>
            time =>
            {
                double up = Smooth((time - start) / ramp);
                double down = Smooth((time - start - ramp - hold) / ramp);
                return (float)(amount * (up - down));
            };

        /// <summary>
        /// Interrupts the march, like people do for a jump. The step at hand is finished first. Call it
        /// in the order of the pauses.
        /// </summary>
        /// <param name="from">Time from which no further step begins.</param>
        /// <param name="to">Time at which the next step begins.</param>
        /// <param name="sameLeg">True when the leg goes on that made the last step.</param>
        public void Stand(double from, double to, bool sameLeg = false)
        {
            Func<double, (float, float)> legs = Legs;
            Func<double, float> bounce = Bounce;
            double end = firstStep + (Math.Ceiling((from - firstStep) / stepTime) * stepTime);
            double skipped = to - end - (sameLeg ? stepTime : 0);
            Legs = time => time < end ? legs(time) : time < to ? (0f, 0f) : legs(time - skipped);
            Bounce = time => time < end ? bounce(time) : time < to ? 0f : bounce(time - skipped);
            firstStep = to;
        }

        /// <summary>Marching with one foot always down, or jogging when it bounces.</summary>
        public void March(double start, double stop, float stepsPerMinute, float lift, float bounce)
        {
            double turn = Math.PI * stepsPerMinute / 60.0;
            stepTime = 60.0 / stepsPerMinute;
            firstStep = start;
            Legs = time =>
            {
                if (time < start || time > stop)
                {
                    return (0f, 0f);
                }

                float swing = (float)Math.Sin((time - start) * turn);
                return (Math.Max(0f, swing) * lift, Math.Max(0f, -swing) * lift);
            };
            Bounce = time => time < start || time > stop
                ? 0f
                : (float)Math.Abs(Math.Sin((time - start) * turn)) * bounce;
        }

        /// <summary>
        /// A jump with a bend before it and another one that absorbs the landing. The feet leave
        /// the floor at the given time.
        /// </summary>
        public static Func<double, (float Hips, float Feet)> Jump(
            double takeOff, float height, float bend = 0.25f, float landing = 0.25f)
        {
            double flight = 2.0 * Math.Sqrt(2.0 * height / Gravity);
            double speed = Gravity * flight / 2.0;
            Func<double, float> before = Pulse(takeOff - 0.35, 0.05, bend, 0.15);
            Func<double, float> after = Pulse(takeOff + flight, 0.02, landing, 0.12);
            return time =>
            {
                double air = time - takeOff;
                bool flying = air > 0 && air < flight;
                float up = flying ? (float)((speed * air) - (Gravity * air * air / 2.0)) : 0f;
                float dip = flying ? 0f : before(time) + after(time);
                return (up - dip, up);
            };
        }

        /// <summary>Several jumps, one after the other.</summary>
        public static Func<double, (float Hips, float Feet)> Jumps(float height, params double[] takeOffs)
        {
            Func<double, (float Hips, float Feet)>[] jumps =
                takeOffs.Select(time => Jump(time, height)).ToArray();
            return time => (jumps.Sum(jump => jump(time).Hips), jumps.Sum(jump => jump(time).Feet));
        }

        /// <summary>Writes the pose of a moment into a frame.</summary>
        public void Pose(double time, PoseFrame frame)
        {
            frame.Time = time;
            frame.HalfWidth = View.HalfWidth;
            (float hopHips, float hopFeet) = Hop(time);
            (float leftLeg, float rightLeg) = Legs(time);
            float bounce = Bounce(time);
            float squat = Squat(time);
            float walk = Walk(time);
            float lean = Lean(time);
            float hips = hopHips + bounce - squat;
            float upper = Hidden(time) ? 0.1f : 0.95f;
            float legs = Hidden(time) || LegsHidden(time) ? 0.1f : LegConfidence;

            Put(frame, BodyPoint.LeftShoulder, -0.09f, HipHeight + Torso, walk + lean, hips - Bow(time), upper);
            Put(frame, BodyPoint.RightShoulder, 0.09f, HipHeight + Torso, walk + lean, hips - Bow(time), upper);
            Put(frame, BodyPoint.LeftHip, -0.05f, HipHeight, walk + (lean * 0.3f), hips, upper);
            Put(frame, BodyPoint.RightHip, 0.05f, HipHeight, walk + (lean * 0.3f), hips, upper);
            float knees = hopFeet + (bounce * 0.5f) - (squat * 0.4f);
            float feet = hopFeet + (bounce * BounceOffTheFloor);
            Put(frame, BodyPoint.LeftKnee, -0.05f, KneeHeight, walk, knees + leftLeg, legs);
            Put(frame, BodyPoint.RightKnee, 0.05f, KneeHeight, walk, knees + rightLeg, legs);
            Put(frame, BodyPoint.LeftAnkle, -0.05f, FootHeight, walk, feet + leftLeg, legs);
            Put(frame, BodyPoint.RightAnkle, 0.05f, FootHeight, walk, feet + rightLeg, legs);

            (float leftArm, float rightArm) = Arms(time);
            float hands = HandsHidden(time) ? 0.1f : upper;
            (float leftOut, float leftUp) = Reach(leftArm);
            (float rightOut, float rightUp) = Reach(rightArm);
            float shoulders = hips - Bow(time);
            Put(frame, BodyPoint.LeftWrist, -0.09f, HipHeight + Torso, walk + lean - leftOut, shoulders + leftUp, hands);
            Put(frame, BodyPoint.RightWrist, 0.09f, HipHeight + Torso, walk + lean + rightOut, shoulders + rightUp, hands);
        }

        private (float Out, float Up) Reach(float raised)
        {
            double angle = Math.PI * raised;
            return (0.14f + (ArmsAside * 1.05f * (float)Math.Sin(angle)), -Arm * (float)Math.Cos(angle));
        }

        private static double Smooth(double x)
        {
            x = Math.Min(1.0, Math.Max(0.0, x));
            return x * x * (3.0 - (2.0 * x));
        }

        private void Put(PoseFrame frame, BodyPoint point, float x, float y, float right, float up, float confidence)
        {
            float worldX = (((x * Facing) + (right * Torso)) * Scale) + Error();
            float worldY = ((y + (up * Torso)) * Scale) + Error();

            // Picture of a camera that looks at the player, written without using CameraView.
            float aspect = CameraOnItsSide ? 720f / 1280f : 1280f / 720f;
            float u = 0.5f + ((PictureMirrored ? worldX : -worldX) / aspect);
            float v = 0.5f - worldY;
            frame[point] = CameraOnItsSide
                ? View.ToPlayer(v, 1f - u, confidence)
                : View.ToPlayer(u, v, confidence);
        }

        // Sum of uniform values: close to normally spread, with a bounded worst case.
        private float Error() =>
            Noise * (float)((random.NextDouble() + random.NextDouble() + random.NextDouble() - 1.5) * 2.0);
    }
}
