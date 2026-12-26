using System;

namespace MoveRush.Motion
{
    /// <summary>
    /// What can be tuned about the motion control. Lengths are in torso lengths of the player and
    /// times in seconds. The fields are public so that a configuration asset can hold and show them.
    /// Limits that follow from how a body or a picture works stay in the class that uses them.
    /// </summary>
    [Serializable]
    public sealed class MotionSettings
    {
        /// <summary>Raised when a changed default would make old results incomparable.</summary>
        public const int Version = 1;

        /// <summary>Time that the player stands still for the calibration.</summary>
        public float calibrationTime = 2f;

        /// <summary>Least number of good poses for the calibration.</summary>
        public int calibrationPoses = 24;

        /// <summary>Time to get ready before a run starts or goes on.</summary>
        public float countdown = 3f;

        /// <summary>Least confidence for shoulders and hips.</summary>
        public float torsoConfidence = 0.5f;

        /// <summary>Least confidence for knees and ankles.</summary>
        public float legConfidence = 0.4f;

        /// <summary>Least confidence for the wrists.</summary>
        public float handConfidence = 0.5f;

        /// <summary>
        /// Least confidence for the ankles while the player is measured. Feet below the picture are
        /// still reported inside it, only with less confidence, and would spoil the pace.
        /// </summary>
        public float calibrationFeet = 0.8f;

        /// <summary>Missing upper body that long means that the player is gone.</summary>
        public float lostAfter = 0.5f;

        /// <summary>The upper body has to be back that long before tracking counts again.</summary>
        public float foundAfter = 0.3f;

        /// <summary>A pose older than this describes the past and is thrown away.</summary>
        public float oldestPose = 0.25f;

        /// <summary>Quiet standing needed before control starts or returns.</summary>
        public float neutralHold = 0.4f;

        /// <summary>Time over which a jogging player is averaged instead. Two steps should fit in.</summary>
        public float neutralAverage = 1f;

        /// <summary>Not finding the calibrated stance for this long asks for a new calibration.</summary>
        public float neutralPatience = 5f;

        /// <summary>Sideways movement that asks for a lane.</summary>
        public float laneEnter = 0.35f;

        /// <summary>The body has to come back this close to the middle before the next one.</summary>
        public float laneExit = 0.18f;

        /// <summary>Shortest time between two lane requests.</summary>
        public float laneRest = 0.15f;

        /// <summary>Distance from the middle of one lane to the next, when the position decides.</summary>
        public float zoneWidth = 1f;

        /// <summary>
        /// This far beside the middle the lane on that side begins. Together with
        /// <see cref="zoneExit"/> it has to give <see cref="zoneWidth"/>, or one way is longer than back.
        /// </summary>
        public float zoneEnter = 0.6f;

        /// <summary>Coming back this close to the middle leaves it.</summary>
        public float zoneExit = 0.4f;

        /// <summary>Time between two lane requests. A runner needs 0.16 seconds for a lane.</summary>
        public float zoneRest = 0.2f;

        /// <summary>Hip rise that can be a jump.</summary>
        public float jumpRise = 0.16f;

        /// <summary>Rise of the lower foot that can be a jump.</summary>
        public float jumpFeet = 0.08f;

        /// <summary>Least upward speed of the hips at take-off, per second.</summary>
        public float jumpSpeed = 1.4f;

        /// <summary>Height of the lower hand above the shoulders that can replace a jump.</summary>
        public float handsUp = 0.2f;

        /// <summary>Height of the lower hand that ends it. Negative is below the shoulders.</summary>
        public float handsDown = -0.1f;

        /// <summary>Longest time that landing may absorb before a low body is a crouch.</summary>
        public float landing = 0.35f;

        /// <summary>Lowered hips that ask for a slide. Far less than a full squat.</summary>
        public float crouchEnter = 0.35f;

        /// <summary>Hips this close to normal end the crouch.</summary>
        public float crouchExit = 0.18f;

        /// <summary>The body has to stay low that long, so that bending before a jump is no slide.</summary>
        public float crouchHold = 0.1f;

        /// <summary>
        /// Lead of one leg over the other that counts as a step. The pose model shows less than half
        /// of a small step.
        /// </summary>
        public float stepLead = 0.06f;

        /// <summary>Further lead needed per torso length of lean, because leaning moves the legs a little.</summary>
        public float leanLead = 0.15f;

        /// <summary>Steps that follow faster than this are shaking, not marching.</summary>
        public float shortestStep = 0.18f;

        /// <summary>Without a step for this long the player has stopped.</summary>
        public float longestStep = 1.1f;

        /// <summary>After a jump or a crouch the player has this long to go on marching.</summary>
        public float longestPause = 1.5f;

        /// <summary>After standing on both feet for this long, either leg may start.</summary>
        public float standingStill = 1f;

        /// <summary>Pace that the first step gives at once, from 0 to 1.</summary>
        public float firstStepPace = 0.4f;

        /// <summary>Steps per minute for the first step's pace. Slower marching keeps that pace.</summary>
        public float easyCadence = 80f;

        /// <summary>Steps per minute for full pace. More brings nothing, so nobody has to sprint.</summary>
        public float fullCadence = 150f;

        /// <summary>How fast the pace grows, per second.</summary>
        public float paceGain = 3f;

        /// <summary>How fast the pace falls, per second.</summary>
        public float paceLoss = 2f;

        /// <summary>Seconds over which slow drift from the starting spot is forgiven.</summary>
        public float driftTime = 4f;

        /// <summary>Drift beyond this needs a new calibration.</summary>
        public float driftLimit = 0.6f;

        /// <summary>Smoothing at rest, in hertz. Higher is quicker and shakier.</summary>
        public float restCutoff = 4f;

        /// <summary>How much of the smoothing goes away while the body moves quickly.</summary>
        public float speedCutoff = 4f;

        /// <summary>Creates the settings of a preset.</summary>
        /// <param name="sensitivity">Preset to use.</param>
        public static MotionSettings For(MotionSensitivity sensitivity)
        {
            float scale = sensitivity switch
            {
                MotionSensitivity.Gentle => 0.8f,
                MotionSensitivity.Firm => 1.25f,
                _ => 1f
            };

            var settings = new MotionSettings();
            settings.laneEnter *= scale;
            settings.laneExit *= scale;
            settings.zoneWidth *= scale;
            settings.zoneEnter *= scale;
            settings.zoneExit *= scale;
            settings.jumpRise *= scale;
            settings.jumpFeet *= scale;
            settings.handsUp *= scale;
            settings.crouchEnter *= scale;
            settings.crouchExit *= scale;
            settings.stepLead *= scale;
            return settings;
        }

        /// <summary>
        /// Raises a threshold for someone who sways a lot while standing, within reasonable bounds.
        /// </summary>
        /// <param name="threshold">Threshold of the preset.</param>
        /// <param name="sway">Natural movement found during the calibration.</param>
        /// <param name="most">Largest allowed increase.</param>
        public static float AboveSway(float threshold, float sway, float most = 1.4f) =>
            Math.Min(Math.Max(threshold, sway * 5f), threshold * most);
    }
}
