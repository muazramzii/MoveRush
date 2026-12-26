namespace MoveRush.Motion.Flow
{
    /// <summary>
    /// How the player controls the runner. Nothing changes during a run, because its result belongs
    /// on one board. A practice in progress asks again for whatever is done in another way now.
    /// </summary>
    public sealed class ControlChoice
    {
        private readonly PracticeLog practice;

        /// <summary>Starts with leaning and hopping.</summary>
        /// <param name="practice">Movements shown so far.</param>
        public ControlChoice(PracticeLog practice)
        {
            this.practice = practice;
        }

        /// <summary>How the player asks for a jump.</summary>
        public JumpStyle Jump { get; private set; }

        /// <summary>How the player asks for a lane.</summary>
        public LaneStyle Lanes { get; private set; }

        /// <summary>True from the first countdown to the end of the run.</summary>
        public bool IsLocked { get; internal set; }

        /// <summary>Chooses how to ask for a jump.</summary>
        /// <param name="style">Way that counts from now on.</param>
        /// <returns>False during a run.</returns>
        public bool Choose(JumpStyle style)
        {
            if (!IsLocked && style != Jump)
            {
                Jump = style;
                practice.Forget(PracticeMoves.Jump);
            }

            return style == Jump;
        }

        /// <summary>Chooses how to ask for a lane.</summary>
        /// <param name="style">Way that counts from now on.</param>
        /// <returns>False during a run.</returns>
        public bool Choose(LaneStyle style)
        {
            if (!IsLocked && style != Lanes)
            {
                Lanes = style;
                practice.Forget(PracticeMoves.Left | PracticeMoves.Right);
            }

            return style == Lanes;
        }
    }
}
