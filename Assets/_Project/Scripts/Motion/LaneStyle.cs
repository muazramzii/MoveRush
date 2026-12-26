namespace MoveRush.Motion
{
    /// <summary>How the player asks for a lane.</summary>
    public enum LaneStyle
    {
        /// <summary>One lean or small step is one lane. Then the player comes back to the middle.</summary>
        Lean = 0,

        /// <summary>The runner takes the lane in which the player stands: left, middle or right.</summary>
        Position = 1
    }
}
