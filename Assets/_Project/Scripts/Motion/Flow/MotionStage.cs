namespace MoveRush.Motion.Flow
{
    /// <summary>Where the player is between switching the camera on and running.</summary>
    public enum MotionStage
    {
        /// <summary>There are no pictures. The camera status says why.</summary>
        NoCamera = 0,

        /// <summary>Nobody is visible.</summary>
        Searching = 1,

        /// <summary>Somebody is visible but has to change something first.</summary>
        Positioning = 2,

        /// <summary>The player stands well and is measured.</summary>
        Calibrating = 3,

        /// <summary>The player tries the movements without a run.</summary>
        Practice = 4,

        /// <summary>
        /// The player was measured. Whether they stand ready right now is said by
        /// <c>MotionFlow.CanStart</c>, which turns false when they walk away.
        /// </summary>
        Ready = 5,

        /// <summary>A run starts or goes on in a moment.</summary>
        Countdown = 6,

        /// <summary>Movements control the run.</summary>
        Running = 7,

        /// <summary>The player is out of the picture. The run has to stand still.</summary>
        Lost = 8,

        /// <summary>The player is back but does not stand upright and still yet.</summary>
        Returning = 9,

        /// <summary>The player asked for a pause. Only the player ends it.</summary>
        Paused = 10
    }
}
