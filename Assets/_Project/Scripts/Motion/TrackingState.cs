namespace MoveRush.Motion
{
    /// <summary>How much of the player the camera can currently be trusted with.</summary>
    public enum TrackingState
    {
        /// <summary>No usable body. The run has to pause.</summary>
        Lost = 0,

        /// <summary>Only the upper body is reliable, or it is briefly missing.</summary>
        Limited = 1,

        /// <summary>Upper body and legs are reliable.</summary>
        Good = 2
    }
}
