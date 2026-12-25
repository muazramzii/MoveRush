namespace MoveRush.Motion.Flow
{
    /// <summary>What the camera can do at the moment.</summary>
    public enum CameraStatus
    {
        /// <summary>No camera is connected, or it was unplugged.</summary>
        Missing = 0,

        /// <summary>The player has not answered the question for permission yet.</summary>
        AwaitingPermission = 1,

        /// <summary>The player or the system does not allow the camera.</summary>
        Denied = 2,

        /// <summary>The camera or the pose model does not start, or another program uses the camera.</summary>
        Failed = 3,

        /// <summary>Pictures arrive.</summary>
        Working = 4
    }
}
