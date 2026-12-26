using System;
using System.Collections.Generic;

namespace MoveRush.Simulation.Arcade
{
    /// <summary>
    /// Plans the obstacles of an endless run, tile by tile. The same seed gives the same track. There
    /// is always a way that changes at most one lane between two rows, for players who only dodge and
    /// for players who have just jumped or slid past something.
    /// </summary>
    public sealed class ObstacleTrack
    {
        private readonly TrackRules rules;
        private readonly IReadOnlyList<ObstacleKind> kinds;
        private readonly ObstacleRowPlanner rows = new ObstacleRowPlanner();
        private readonly LayoutRandom random;
        private readonly List<int> order = new List<int>();
        private readonly List<int> unlocked = new List<int>();
        private readonly List<float> weights = new List<float>();
        private Row last;
        private Row next;

        /// <summary>Starts a track.</summary>
        /// <param name="rules">How dense the track may become.</param>
        /// <param name="kinds">Obstacles to choose from.</param>
        /// <param name="seed">Seed of the run.</param>
        public ObstacleTrack(TrackRules rules, IReadOnlyList<ObstacleKind> kinds, uint seed)
        {
            this.rules = rules;
            this.kinds = kinds;
            random = new LayoutRandom(seed, LayoutRandom.Obstacles);
            last = new Row(rules.LaneCount);
            next = new Row(rules.LaneCount);
            rows.Reset(rules.SafeStart);
        }

        /// <summary>Plans the rows that begin on a tile. Call it once per tile, in order.</summary>
        /// <param name="start">Distance into the run at which the tile begins.</param>
        /// <param name="length">Length of the tile in metres.</param>
        /// <param name="speed">Speed of the runner there.</param>
        /// <param name="intensity">Difficulty there, from zero to one.</param>
        /// <param name="tier">Difficulty tier there.</param>
        /// <param name="obstacles">Receives the obstacles. A long one may reach into the next tile.</param>
        public void Plan(
            float start, float length, float speed, float intensity, int tier, List<PlannedObstacle> obstacles)
        {
            obstacles.Clear();
            Unlock(tier);
            float perTile = rules.MinRowsPerTile + ((rules.MaxRowsPerTile - rules.MinRowsPerTile) * intensity);
            float gap = ObstacleRowPlanner.GetSpacing(length, perTile, rules.MinGap, speed, rules.ReactionSeconds);
            if (unlocked.Count == 0 || float.IsPositiveInfinity(gap))
            {
                return;
            }

            while (rows.TryGetRow(start, length, out float offset))
            {
                float longest = AddRow(start + offset, obstacles);
                rows.Advance(gap * random.Between(1f, 1f + rules.Jitter), longest);
            }
        }

        private void Unlock(int tier)
        {
            unlocked.Clear();
            weights.Clear();
            for (int i = 0; i < kinds.Count; i++)
            {
                if (tier >= kinds[i].MinTier)
                {
                    unlocked.Add(i);
                    weights.Add(kinds[i].Weight);
                }
            }
        }

        private float AddRow(float start, List<PlannedObstacle> obstacles)
        {
            int most = rules.LaneCount - rules.MinFreeLanes;
            int wanted = most > 0 ? 1 + random.Below(most) : 0;
            float longest = 0f;
            next.Clear();
            Shuffle();
            foreach (int lane in order)
            {
                if (wanted == 0)
                {
                    break;
                }

                int kind = unlocked[random.Pick(weights)];
                next.Block(lane, kinds[kind].IsPassable);
                if (!next.CanFollow(last))
                {
                    next.Free(lane);
                    continue;
                }

                obstacles.Add(new PlannedObstacle(kind, lane, start, kinds[kind].Length));
                longest = Math.Max(longest, kinds[kind].Length);
                wanted--;
            }

            (last, next) = (next, last);
            return longest;
        }

        private void Shuffle()
        {
            order.Clear();
            for (int lane = 0; lane < rules.LaneCount; lane++)
            {
                order.Insert(random.Below(lane + 1), lane);
            }
        }

        /// <summary>What a row does to each lane.</summary>
        private sealed class Row
        {
            private readonly bool[] free;
            private readonly bool[] passable;

            public Row(int lanes)
            {
                free = new bool[lanes];
                passable = new bool[lanes];
                Clear();
            }

            public void Clear()
            {
                for (int lane = 0; lane < free.Length; lane++)
                {
                    Free(lane);
                }
            }

            public void Free(int lane) => free[lane] = passable[lane] = true;

            public void Block(int lane, bool isPassable)
            {
                free[lane] = false;
                passable[lane] = isPassable;
            }

            // Whoever only dodges finds an empty lane. Whoever jumped or slid finds one to go on in.
            public bool CanFollow(Row before)
            {
                for (int lane = 0; lane < free.Length; lane++)
                {
                    if ((before.free[lane] && !IsNear(free, lane))
                        || (before.passable[lane] && !IsNear(passable, lane)))
                    {
                        return false;
                    }
                }

                return true;
            }

            private static bool IsNear(bool[] lanes, int lane) =>
                lanes[lane]
                || (lane > 0 && lanes[lane - 1])
                || (lane < lanes.Length - 1 && lanes[lane + 1]);
        }
    }
}
