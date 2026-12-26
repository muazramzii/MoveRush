namespace MoveRush.Motion
{
    /// <summary>
    /// The body points that the game needs. Left and right are the player's own, never the side of
    /// the picture. The face is left out on purpose: nothing in the game depends on it.
    /// </summary>
    public enum BodyPoint
    {
        /// <summary>The player's left shoulder.</summary>
        LeftShoulder = 0,

        /// <summary>The player's right shoulder.</summary>
        RightShoulder = 1,

        /// <summary>The player's left hip.</summary>
        LeftHip = 2,

        /// <summary>The player's right hip.</summary>
        RightHip = 3,

        /// <summary>The player's left knee.</summary>
        LeftKnee = 4,

        /// <summary>The player's right knee.</summary>
        RightKnee = 5,

        /// <summary>The player's left ankle.</summary>
        LeftAnkle = 6,

        /// <summary>The player's right ankle.</summary>
        RightAnkle = 7,

        /// <summary>The player's left wrist.</summary>
        LeftWrist = 8,

        /// <summary>The player's right wrist.</summary>
        RightWrist = 9
    }
}
