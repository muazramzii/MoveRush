using System;

namespace MoveRush.Motion
{
    /// <summary>The few measures of a pose that all detectors work with, in picture heights.</summary>
    public readonly struct BodyPosture
    {
        /// <summary>Creates a posture from its measures.</summary>
        public BodyPosture(
            float hipX,
            float hipY,
            float shoulderX,
            float shoulderY,
            float leftLeg,
            float rightLeg,
            float leftFoot,
            float rightFoot)
        {
            HipX = hipX;
            HipY = hipY;
            ShoulderX = shoulderX;
            ShoulderY = shoulderY;
            LeftLeg = leftLeg;
            RightLeg = rightLeg;
            LeftFoot = leftFoot;
            RightFoot = rightFoot;
        }

        /// <summary>Middle of the hips, towards the player's right.</summary>
        public float HipX { get; }

        /// <summary>Middle of the hips, upwards.</summary>
        public float HipY { get; }

        /// <summary>Middle of the shoulders, towards the player's right.</summary>
        public float ShoulderX { get; }

        /// <summary>Middle of the shoulders, upwards.</summary>
        public float ShoulderY { get; }

        /// <summary>Height of the left knee and ankle relative to the hips.</summary>
        public float LeftLeg { get; }

        /// <summary>Height of the right knee and ankle relative to the hips.</summary>
        public float RightLeg { get; }

        /// <summary>Height of the left ankle in the picture.</summary>
        public float LeftFoot { get; }

        /// <summary>Height of the right ankle in the picture.</summary>
        public float RightFoot { get; }

        /// <summary>Distance between the middles of hips and shoulders: the body's own ruler.</summary>
        public float Torso
        {
            get
            {
                float x = ShoulderX - HipX;
                float y = ShoulderY - HipY;
                return (float)Math.Sqrt((x * x) + (y * y));
            }
        }

        /// <summary>Measures a pose.</summary>
        /// <param name="frame">Pose to measure.</param>
        public static BodyPosture Of(PoseFrame frame)
        {
            PosePoint leftHip = frame[BodyPoint.LeftHip];
            PosePoint rightHip = frame[BodyPoint.RightHip];
            PosePoint leftShoulder = frame[BodyPoint.LeftShoulder];
            PosePoint rightShoulder = frame[BodyPoint.RightShoulder];
            float leftFoot = frame[BodyPoint.LeftAnkle].Y;
            float rightFoot = frame[BodyPoint.RightAnkle].Y;
            float hipY = (leftHip.Y + rightHip.Y) / 2f;

            return new BodyPosture(
                (leftHip.X + rightHip.X) / 2f,
                hipY,
                (leftShoulder.X + rightShoulder.X) / 2f,
                (leftShoulder.Y + rightShoulder.Y) / 2f,
                ((frame[BodyPoint.LeftKnee].Y + leftFoot) / 2f) - hipY,
                ((frame[BodyPoint.RightKnee].Y + rightFoot) / 2f) - hipY,
                leftFoot,
                rightFoot);
        }
    }
}
