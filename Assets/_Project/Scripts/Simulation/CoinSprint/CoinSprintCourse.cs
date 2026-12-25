using System;
using System.Collections.Generic;

namespace MoveRush.Simulation.CoinSprint
{
    /// <summary>What stands in one lane of a row.</summary>
    public enum HazardKind
    {
        /// <summary>The lane is clear.</summary>
        None = 0,

        /// <summary>Fills the lane; change lanes.</summary>
        Block = 1,

        /// <summary>Low gate; jump.</summary>
        Low = 2,

        /// <summary>Overhead gate; slide.</summary>
        High = 3
    }

    /// <summary>One row of hazards across the track.</summary>
    public sealed class CourseRow
    {
        internal CourseRow(int distanceMm, int guideLane, HazardKind[] hazards)
        {
            DistanceMm = distanceMm;
            GuideLane = guideLane;
            Hazards = Array.AsReadOnly(hazards);
        }

        /// <summary>Hazard per lane.</summary>
        public IReadOnlyList<HazardKind> Hazards { get; }

        /// <summary>Position of the row.</summary>
        public int DistanceMm { get; }

        /// <summary>Lane of the route that is guaranteed to be passable.</summary>
        public int GuideLane { get; }
    }

    /// <summary>One coin.</summary>
    public readonly struct CourseCoin
    {
        /// <summary>Creates the coin.</summary>
        /// <param name="distanceMm">Position on the track.</param>
        /// <param name="lane">Lane the coin floats in.</param>
        /// <param name="airborne">True when only a jumping runner can take it.</param>
        public CourseCoin(int distanceMm, int lane, bool airborne)
        {
            DistanceMm = distanceMm;
            Lane = lane;
            Airborne = airborne;
        }

        /// <summary>Position on the track.</summary>
        public int DistanceMm { get; }

        /// <summary>Lane the coin floats in.</summary>
        public int Lane { get; }

        /// <summary>True when only a jumping runner can take it.</summary>
        public bool Airborne { get; }
    }

    /// <summary>
    /// The complete layout for one seed. A guided route moves at most one lane between rows and is
    /// never blocked, and the coins follow it, so the reward always points at a way through.
    /// </summary>
    public sealed class CoinSprintCourse
    {
        private readonly List<CourseRow> rows = new List<CourseRow>(96);
        private readonly List<CourseCoin> coins = new List<CourseCoin>(512);

        /// <summary>Generates the layout.</summary>
        /// <param name="seed">Shared challenge seed.</param>
        public CoinSprintCourse(uint seed)
        {
            Seed = seed;
            Generate();
        }

        /// <summary>Seed the layout was generated from.</summary>
        public uint Seed { get; }

        /// <summary>Rows ordered by distance.</summary>
        public IReadOnlyList<CourseRow> Rows => rows;

        /// <summary>Coins ordered by distance. The index is the stable coin identifier.</summary>
        public IReadOnlyList<CourseCoin> Coins => coins;

        /// <summary>Fingerprint of the layout, used to prove two implementations agree.</summary>
        /// <returns>A 64-bit FNV-1a hash.</returns>
        public ulong ComputeDigest()
        {
            ulong hash = 14695981039346656037UL;

            foreach (CourseRow row in rows)
            {
                hash = Mix(hash, row.DistanceMm);
                foreach (HazardKind hazard in row.Hazards)
                {
                    hash = Mix(hash, (int)hazard);
                }
            }

            foreach (CourseCoin coin in coins)
            {
                hash = Mix(hash, coin.DistanceMm);
                hash = Mix(hash, coin.Lane * 2 + (coin.Airborne ? 1 : 0));
            }

            return hash;
        }

        private static ulong Mix(ulong hash, int value)
        {
            unchecked
            {
                return (hash ^ (uint)value) * 1099511628211UL;
            }
        }

        private void Generate()
        {
            int distance = CoinSprintRules.FirstRowMm;
            int guide = CoinSprintRules.StartLane;
            int consecutiveActions = 0;

            for (int index = 0; distance < CoinSprintRules.CourseLengthMm; index++)
            {
                SeededRandom random = new SeededRandom(Seed, index);
                int gapTicks = CoinSprintRules.MinRowTicks + random.Next(CoinSprintRules.RowTicksSpread);
                int nextGuide = Clamp(guide + random.Next(3) - 1);
                HazardKind action = PickGuideAction(random.Next(100), index, ref consecutiveActions);

                if (index > 0)
                {
                    int speed = CoinSprintRules.SpeedAt(distance);
                    int previous = distance;
                    distance += speed * gapTicks;
                    AddCoinLine(previous, distance, guide, nextGuide, 4 + random.Next(3));
                }

                guide = nextGuide;
                AddRow(ref random, distance, guide, action);
            }
        }

        private static HazardKind PickGuideAction(int roll, int index, ref int consecutive)
        {
            HazardKind action = roll < 45 ? HazardKind.None : roll < 75 ? HazardKind.Low : HazardKind.High;

            if (index < CoinSprintRules.IntroRows || consecutive >= CoinSprintRules.MaxConsecutiveActions)
            {
                action = HazardKind.None;
            }

            consecutive = action == HazardKind.None ? 0 : consecutive + 1;
            return action;
        }

        private void AddRow(ref SeededRandom random, int distance, int guide, HazardKind action)
        {
            HazardKind[] hazards = new HazardKind[CoinSprintRules.LaneCount];

            for (int lane = 0; lane < CoinSprintRules.LaneCount; lane++)
            {
                if (lane == guide)
                {
                    hazards[lane] = action;
                    continue;
                }

                int roll = random.Next(100);
                hazards[lane] = roll < 50 ? HazardKind.Block
                    : roll < 65 ? HazardKind.Low
                    : roll < 80 ? HazardKind.High
                    : HazardKind.None;
            }

            rows.Add(new CourseRow(distance, guide, hazards));

            if (action == HazardKind.Low)
            {
                coins.Add(new CourseCoin(distance, guide, true));
            }
        }

        private void AddCoinLine(int from, int to, int fromLane, int toLane, int count)
        {
            // The faster end of the segment sets the margin, so a jump that crosses a speed step
            // still lands before the next ground coin.
            int margin = CoinSprintRules.SpeedAt(to) * CoinSprintRules.CoinMarginTicks;
            int start = from + margin;
            int length = to - margin - start;

            for (int i = 0; i < count; i++)
            {
                int lane = i < count / 2 ? fromLane : toLane;
                coins.Add(new CourseCoin(start + length * i / (count - 1), lane, false));
            }
        }

        private static int Clamp(int lane)
        {
            return lane < 0 ? 0 : lane >= CoinSprintRules.LaneCount ? CoinSprintRules.LaneCount - 1 : lane;
        }
    }
}
