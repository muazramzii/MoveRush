namespace MoveRush.Simulation.CoinSprint
{
    /// <summary>
    /// One Coin Sprint. Feed it commands and step it: the same commands on the same ticks always
    /// give the same coins, which is what lets the server recount a run instead of trusting it.
    /// The first hit ends it.
    /// </summary>
    public sealed class CoinSprintRun
    {
        private readonly CoinSprintCourse course;
        private int nextCoin;
        private int nextRow;
        private int previousLane = CoinSprintRules.StartLane;
        private int laneTicks;
        private int waitingLane;
        private int jumpTicks;
        private bool isDucking;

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

        /// <summary>True while low enough for a high gate. Ducking in the air counts from the landing.</summary>
        public bool IsSliding => isDucking && !IsAirborne;

        /// <summary>True while the player is marching.</summary>
        public bool IsPaceActive { get; private set; }

        /// <summary>Coins collected. This is the competitive result.</summary>
        public int Coins { get; private set; }

        /// <summary>Rows passed.</summary>
        public int Cleared { get; private set; }

        /// <summary>True once the runner has hit something. Nothing changes any more after that.</summary>
        public bool IsCrashed { get; private set; }

        /// <summary>True after a hit or once the clock has run out.</summary>
        public bool IsFinished => IsCrashed || Tick >= CoinSprintRules.DurationTicks;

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
                    if (!IsAirborne)
                    {
                        jumpTicks = CoinSprintRules.JumpTicks;
                    }

                    break;
                case RunCommand.Slide:
                    isDucking = true;
                    break;
                case RunCommand.SlideEnd:
                    isDucking = false;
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

            Tick++;
            if (IsPaceActive)
            {
                Move();
            }

            if (!IsCrashed)
            {
                TickTimers();
            }
        }

        private void Move()
        {
            int from = DistanceMm;
            DistanceMm += CoinSprintRules.SpeedAt(from);
            if (nextRow < course.Rows.Count && IsHitBy(course.Rows[nextRow], from))
            {
                // A hit comes first, so the tick that ends the run collects nothing.
                IsCrashed = true;
                waitingLane = 0;
                return;
            }

            CollectCoins();
            if (nextRow < course.Rows.Count
                && DistanceMm > course.Rows[nextRow].DistanceMm + CoinSprintRules.BlockHalfDepthMm)
            {
                Cleared++;
                nextRow++;
            }
        }

        // One lane change can wait for the one before it. The latest wins.
        private void ChangeLane(int direction)
        {
            if (laneTicks > 0)
            {
                waitingLane = direction;
                return;
            }

            int next = TargetLane + direction;
            if (next < 0 || next >= CoinSprintRules.LaneCount)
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

        // Looks at the whole way of this tick, so no speed is high enough to pass through anything.
        private bool IsHitBy(CourseRow row, int from)
        {
            HazardKind hazard = row.Hazards[Lane];
            int halfDepth = hazard == HazardKind.Block
                ? CoinSprintRules.BlockHalfDepthMm
                : CoinSprintRules.GateHalfDepthMm;

            if (DistanceMm < row.DistanceMm - halfDepth || from >= row.DistanceMm + halfDepth)
            {
                return false;
            }

            return hazard == HazardKind.Block
                   || (hazard == HazardKind.Low && !IsAirborne)
                   || (hazard == HazardKind.High && !IsSliding);
        }

        private void TickTimers()
        {
            jumpTicks = Decrease(jumpTicks);
            laneTicks = Decrease(laneTicks);
            if (laneTicks == 0 && waitingLane != 0)
            {
                int direction = waitingLane;
                waitingLane = 0;
                ChangeLane(direction);
            }
        }

        private static int Decrease(int value) => value > 0 ? value - 1 : 0;
    }
}
