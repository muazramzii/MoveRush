using System;

namespace MoveRush.Network
{
    /// <summary>Boards are kept apart by the way the game was controlled.</summary>
    public enum Division
    {
        /// <summary>Body movement only.</summary>
        Motion,

        /// <summary>Body movement with help, such as a low-impact jump.</summary>
        MotionAssisted,

        /// <summary>Keyboard or controller.</summary>
        Keyboard
    }

    /// <summary>Names of the divisions in the API.</summary>
    public static class DivisionNames
    {
        /// <summary>Name in requests and answers.</summary>
        /// <param name="division">Division to name.</param>
        /// <returns>The name.</returns>
        public static string ToName(this Division division)
        {
            return division switch
            {
                Division.Motion => "motion",
                Division.MotionAssisted => "motion_assisted",
                Division.Keyboard => "keyboard",
                _ => throw new ArgumentOutOfRangeException(nameof(division))
            };
        }
    }
}
