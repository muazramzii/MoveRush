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

        /// <summary>Slide.</summary>
        Slide = 4,

        /// <summary>The player started marching.</summary>
        PaceStart = 5,

        /// <summary>The player stopped marching, or tracking was lost.</summary>
        PaceStop = 6
    }

    /// <summary>
    /// One Coin Sprint. Feed it commands and step it: the same commands on the same ticks always
    /// give the same coins, which is what lets the server recount a run instead of trusting it.
    /// </summary>
    public sealed class CoinSprintRun
    {
        private readonly CoinSprintCourse course;
        private int nextCoin;
        private int nextRow;
        private bool rowHit;
        private int previousLane = CoinSprintRules.StartLane;
        private int laneTicks;
        private int jumpTicks;
        private int slideTicks;
        private int recoveryTicks;
        private int stumbleTicks;

        /// <summary>Creates a run at the start of a course.</summary>
        /// <param name="course">Layout to run on.</param>
        public CoinSprintRun(CoinSprintCourse course)
        {
            this.course = course;
        }

        /// <summary>Steps taken so far.</summary>
        public int Tick { get; private set; }

        /// <summary>Position on the track.</summary>
        public int DistanceMm { get; private set; }

        /// <summary>Lane the runner is heading for.</summary>
        public int TargetLane { get; private set; } = CoinSprintRules.StartLane;

        /// <summary>Lane that counts for coins and hits.</summary>
        public int Lane => laneTicks > CoinSprintRules.LaneChangeTicks / 2 ? previousLane : TargetLane;

        /// <summary>True while off the ground.</summary>
        public bool IsAirborne => jumpTicks > 0;

        /// <summary>True while sliding.</summary>
        public bool IsSliding => slideTicks > 0;

        /// <summary>True while recovering from a hit.</summary>
        public bool IsStumbling => stumbleTicks > 0;

        /// <summary>True while the player is marching.</summary>
        public bool IsPaceActive { get; private set; }

        /// <summary>Coins collected. This is the competitive result.</summary>
        public int Coins { get; private set; }

        /// <summary>Rows passed without a hit.</summary>
        public int Cleared { get; private set; }

        /// <summary>Rows that were hit.</summary>
        public int Hits { get; private set; }

        /// <summary>Rows cleared since the last hit.</summary>
        public int Combo { get; private set; }

        /// <summary>Longest streak of cleared rows.</summary>
        public int BestCombo { get; private set; }

        /// <summary>True once the clock has run out.</summary>
        public bool IsFinished => Tick >= CoinSprintRules.DurationTicks;

        /// <summary>
        /// Applies a command on the current tick. A command the rules do not allow right now is
        /// ignored, identically on every machine.
        /// </summary>
        /// <param name="command">Command to apply.</param>
        public void Apply(RunCommand command)
        {
            if (IsFinished)
            {
                return;
            }

            switch (command)
            {
                case RunCommand.PaceStart:
                    IsPaceActive = true;
                    break;
                case RunCommand.PaceStop:
                    IsPaceActive = false;
                    break;
                case RunCommand.Left:
                    ChangeLane(-1);
                    break;
                case RunCommand.Right:
                    ChangeLane(1);
                    break;
                case RunCommand.Jump:
                    if (CanStartAction)
                    {
                        jumpTicks = CoinSprintRules.JumpTicks;
                    }

                    break;
                case RunCommand.Slide:
                    if (CanStartAction)
                    {
                        slideTicks = CoinSprintRules.SlideTicks;
                    }

                    break;
            }
        }

        /// <summary>Advances the run by one tick.</summary>
        public void Step()
        {
            if (IsFinished)
            {
                return;
            }

            if (IsPaceActive && !IsStumbling)
            {
                DistanceMm += CoinSprintRules.SpeedAt(DistanceMm);
                CollectCoins();
                ResolveRow();
            }

            TickTimers();
            Tick++;
        }

        private bool CanStartAction => !IsStumbling && !IsAirborne && !IsSliding && recoveryTicks == 0;

        private void ChangeLane(int direction)
        {
            int next = TargetLane + direction;
            if (IsStumbling || laneTicks > 0 || next < 0 || next >= CoinSprintRules.LaneCount)
            {
                return;
            }

            previousLane = TargetLane;
            TargetLane = next;
            laneTicks = CoinSprintRules.LaneChangeTicks;
        }

        private void CollectCoins()
        {
            while (nextCoin < course.Coins.Count && course.Coins[nextCoin].DistanceMm <= DistanceMm)
            {
                CourseCoin coin = course.Coins[nextCoin++];
                if (coin.Lane == Lane && coin.Airborne == IsAirborne)
                {
                    Coins++;
                }
            }
        }

        private void ResolveRow()
        {
            if (nextRow >= course.Rows.Count)
            {
                return;
            }

            CourseRow row = course.Rows[nextRow];

            if (!rowHit && IsHitBy(row))
            {
                rowHit = true;
                Hits++;
                Combo = 0;
                stumbleTicks = CoinSprintRules.StumbleTicks;
            }

            if (DistanceMm <= row.DistanceMm + CoinSprintRules.BlockHalfDepthMm)
            {
                return;
            }

            if (!rowHit)
            {
                Cleared++;
                Combo++;
                BestCombo = Combo > BestCombo ? Combo : BestCombo;
            }

            rowHit = false;
            nextRow++;
        }

        private bool IsHitBy(CourseRow row)
        {
            HazardKind hazard = row.Hazards[Lane];
            int halfDepth = hazard == HazardKind.Block
                ? CoinSprintRules.BlockHalfDepthMm
                : CoinSprintRules.GateHalfDepthMm;

            if (DistanceMm < row.DistanceMm - halfDepth || DistanceMm > row.DistanceMm + halfDepth)
            {
                return false;
            }

            return hazard == HazardKind.Block
                   || (hazard == HazardKind.Low && !IsAirborne)
                   || (hazard == HazardKind.High && !IsSliding);
        }

        private void TickTimers()
        {
            bool wasActing = IsAirborne || IsSliding;

            laneTicks = Decrease(laneTicks);
            stumbleTicks = Decrease(stumbleTicks);
            recoveryTicks = Decrease(recoveryTicks);
            jumpTicks = Decrease(jumpTicks);
            slideTicks = Decrease(slideTicks);

            if (wasActing && !IsAirborne && !IsSliding)
            {
                recoveryTicks = CoinSprintRules.RecoveryTicks;
            }
        }

        private static int Decrease(int value) => value > 0 ? value - 1 : 0;
    }
}
