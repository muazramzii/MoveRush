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

        /// <summary>The body fills the picture and a jump would leave it.</summary>
        TooClose = 3,

        /// <summary>The body is too small for a reliable pose.</summary>
        TooFar = 4,

        /// <summary>The player stands too far to one side.</summary>
        OffCentre = 5,

        /// <summary>The player does not face the camera.</summary>
        TurnedAway = 6,

        /// <summary>
        /// The right shoulder is on the left. The player shows their back, or the picture is
        /// mirrored without the camera view knowing it, which would swap both lanes.
        /// </summary>
        SidesSwapped = 7,

        /// <summary>The player moved. The measurement starts again.</summary>
        Moving = 8
    }
}
