using System;

namespace MoveRush.Motion.Detection
{
    /// <summary>
    /// Reports once that both hands went up to the head. Swinging arms and one hand at the face stay
    /// below that, and hands that stay up have to come down before they count again.
    /// </summary>
    public sealed class HandsDetector
    {
        private readonly MotionSettings settings;
        private bool isUp;
        private bool isChanging;
        private double lastSeen = double.NegativeInfinity;

        /// <summary>Creates the detector.</summary>
        /// <param name="settings">Thresholds.</param>
        public HandsDetector(MotionSettings settings)
        {
            this.settings = settings;
            Reset();
        }

        /// <summary>Expects the hands to be seen low before they can count.</summary>
        public void Reset()
        {
            isUp = true;
            isChanging = false;
        }

        /// <summary>
        /// Evaluates one pose. Hands that cannot be seen change nothing for a moment. After that they
        /// may have been up for long, so they have to be seen low again. A jump never comes late.
        /// </summary>
        /// <param name="frame">Pose of the player.</param>
        /// <param name="torso">Length of the player's upper body, in picture heights.</param>
        /// <returns>True in the one pose that confirms raised hands.</returns>
        public bool Update(PoseFrame frame, float torso)
        {
            if (frame.Confidence(BodyPoint.LeftWrist, BodyPoint.RightWrist) < settings.handConfidence)
            {
                return false;
            }

            if (frame.Time - lastSeen > settings.oldestPose)
            {
                Reset();
            }

            lastSeen = frame.Time;
            float lower = Math.Min(frame[BodyPoint.LeftWrist].Y, frame[BodyPoint.RightWrist].Y);
            float shoulders = (frame[BodyPoint.LeftShoulder].Y + frame[BodyPoint.RightShoulder].Y) / 2f;
            float height = (lower - shoulders) / torso;

            // A single wrong pose must neither raise the hands nor lower them.
            bool wasChanging = isChanging;
            isChanging = isUp ? height <= settings.handsDown : height >= settings.handsUp;
            if (!isChanging || !wasChanging)
            {
                return false;
            }

            isChanging = false;
            isUp = !isUp;
            return isUp;
        }
    }
}
