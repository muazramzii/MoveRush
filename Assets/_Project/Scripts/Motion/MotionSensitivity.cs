namespace MoveRush.Motion
{
    /// <summary>How large a movement has to be before the game reacts.</summary>
    public enum MotionSensitivity
    {
        /// <summary>Small movements are enough. For limited mobility or little room.</summary>
        Gentle = 0,

        /// <summary>The default.</summary>
        Standard = 1,

        /// <summary>Only large movements count. For lively players who trigger by accident.</summary>
        Firm = 2
    }
}
