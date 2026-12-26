namespace MoveRush.Simulation.CoinSprint
{
    /// <summary>Everything a player can tell a run. The first four match the shared input commands.</summary>
    public enum RunCommand
    {
        /// <summary>Move one lane left.</summary>
        Left = 1,

        /// <summary>Move one lane right.</summary>
        Right = 2,

        /// <summary>Jump.</summary>
        Jump = 3,

        /// <summary>Duck, until <see cref="SlideEnd"/>.</summary>
        Slide = 4,

        /// <summary>The player started marching.</summary>
        PaceStart = 5,

        /// <summary>The player stopped marching, or tracking was lost.</summary>
        PaceStop = 6,

        /// <summary>Stand up again.</summary>
        SlideEnd = 7
    }
}
