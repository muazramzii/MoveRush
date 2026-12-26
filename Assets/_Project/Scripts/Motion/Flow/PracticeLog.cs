namespace MoveRush.Motion.Flow
{
    /// <summary>Remembers which movements the player has shown in practice.</summary>
    public sealed class PracticeLog
    {
        /// <summary>Movements so far.</summary>
        public PracticeMoves Moves { get; private set; }

        /// <summary>True when every movement was shown, or when the player had enough.</summary>
        public bool IsOver { get; private set; }

        /// <summary>Ends the practice at any time. Nobody has to prove every movement.</summary>
        public void End() => IsOver = true;

        /// <summary>Adds what the latest pose showed.</summary>
        /// <param name="gesture">Recognised gesture, or none.</param>
        /// <param name="marching">True while the legs move.</param>
        /// <returns>True when the practice is over.</returns>
        public bool Add(MotionGesture gesture, bool marching)
        {
            Moves |= marching ? PracticeMoves.March : PracticeMoves.None;
            Moves |= gesture switch
            {
                MotionGesture.Left => PracticeMoves.Left,
                MotionGesture.Right => PracticeMoves.Right,
                MotionGesture.Jump => PracticeMoves.Jump,
                MotionGesture.Crouch => PracticeMoves.Crouch,
                _ => PracticeMoves.None
            };
            IsOver |= Moves == PracticeMoves.All;
            return IsOver;
        }

        /// <summary>Asks for a movement again.</summary>
        /// <param name="move">Movement that is done in another way now.</param>
        public void Forget(PracticeMoves move) => Moves &= ~move;
    }
}
