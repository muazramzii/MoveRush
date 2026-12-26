namespace MoveRush.Motion
{
    /// <summary>How the player asks for a jump. Only the chosen way counts.</summary>
    public enum JumpStyle
    {
        /// <summary>A small hop with both feet.</summary>
        Hop = 0,

        /// <summary>
        /// Both hands up to the head, for people who cannot jump or do not want to. The feet stay on
        /// the floor. Such runs belong on the board for assisted play.
        /// </summary>
        RaisedHands = 1
    }
}
