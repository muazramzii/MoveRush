using System;

namespace MoveRush.Motion.Flow
{
    /// <summary>Movements that the player has shown in practice.</summary>
    [Flags]
    public enum PracticeMoves
    {
        /// <summary>None yet.</summary>
        None = 0,

        /// <summary>One lane to the left.</summary>
        Left = 1,

        /// <summary>One lane to the right.</summary>
        Right = 2,

        /// <summary>A jump, in the way that the player chose.</summary>
        Jump = 4,

        /// <summary>A crouch.</summary>
        Crouch = 8,

        /// <summary>Marching on the spot.</summary>
        March = 16,

        /// <summary>Everything.</summary>
        All = Left | Right | Jump | Crouch | March
    }
}
