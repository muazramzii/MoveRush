namespace MoveRush.Motion
{
    /// <summary>A discrete action that the player's body asked for.</summary>
    public enum MotionGesture
    {
        /// <summary>Nothing new.</summary>
        None = 0,

        /// <summary>A lean or step to the player's left.</summary>
        Left = 1,

        /// <summary>A lean or step to the player's right.</summary>
        Right = 2,

        /// <summary>Both feet left the floor.</summary>
        Jump = 3,

        /// <summary>The body was lowered and stayed low.</summary>
        Crouch = 4
    }
}
