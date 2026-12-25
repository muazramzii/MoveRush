namespace MoveRush.Simulation.CoinSprint
{
    /// <summary>Why a run no longer counts for the board. It can still be played to the end.</summary>
    public enum RankingIssue
    {
        /// <summary>Nothing. The run can be submitted.</summary>
        None = 0,

        /// <summary>All pauses together took too long. A computer that hangs is a pause too.</summary>
        PausedTooLong = 1,

        /// <summary>The player changed between body and keyboard.</summary>
        InputChanged = 2,

        /// <summary>More commands than a trace can hold.</summary>
        TooManyCommands = 3
    }
}
