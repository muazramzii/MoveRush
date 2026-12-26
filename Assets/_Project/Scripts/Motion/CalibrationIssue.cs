namespace MoveRush.Motion
{
    /// <summary>What the player has to change before the calibration can go on.</summary>
    public enum CalibrationIssue
    {
        /// <summary>Nothing. Keep standing still.</summary>
        None = 0,

        /// <summary>Shoulders or hips are not visible.</summary>
        BodyNotVisible = 1,

        /// <summary>Knees or feet are not visible.</summary>
        LegsNotVisible = 2,

        /// <summary>
        /// The body fills the picture. A jump would leave it, or a step into the lane at the side when
        /// the position decides about the lane.
        /// </summary>
        TooClose = 3,

        /// <summary>The body is too small for a reliable pose.</summary>
        TooFar = 4,

        /// <summary>The player stands too far to one side.</summary>
        OffCentre = 5,

        /// <summary>The player does not face the camera.</summary>
        TurnedAway = 6,

        /// <summary>
        /// The right shoulder is on the left, so the player shows their back. This does not find a
        /// mirrored picture that the camera view does not know about, because the pose model names
        /// the sides by their look.
        /// </summary>
        SidesSwapped = 7,

        /// <summary>The player moved. The measurement starts again.</summary>
        Moving = 8
    }
}
