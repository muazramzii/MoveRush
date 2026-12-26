using System;
using System.Collections.Generic;
using System.Linq;
using MoveRush.Simulation.Arcade;
using NUnit.Framework;

namespace MoveRush.Tests.Simulation
{
    /// <summary>The obstacles of an endless run are fair on every track, and a track can be repeated.</summary>
    public sealed class ObstacleTrackTests
    {
        private const float Tile = 20f;
        private const int Lanes = 3;

        private static readonly ObstacleKind[] Kinds =
        {
            new ObstacleKind(1.2f, 1f, 0, true),
            new ObstacleKind(1f, 0.8f, 0, true),
            new ObstacleKind(4.5f, 0.7f, 1, false),
            new ObstacleKind(9f, 0.5f, 2, false)
        };

        [Test]
        public void NobodyHasToCrossTwoLanesBetweenTwoRows([Values(5f, 7f, 9f)] float speed)
        {
            int full = 0;
            for (uint seed = 1; seed <= 200; seed++)
            {
                bool[] freeBefore = { true, true, true };
                bool[] openBefore = { true, true, true };
                foreach (List<PlannedObstacle> row in Rows(Plan(seed, speed)))
                {
                    bool[] free = Enumerable.Range(0, Lanes).Select(lane => row.All(item => item.Lane != lane)).ToArray();
                    bool[] open = Enumerable.Range(0, Lanes)
                        .Select(lane => row.All(item => item.Lane != lane || Kinds[item.Kind].IsPassable)).ToArray();
                    for (int lane = 0; lane < Lanes; lane++)
                    {
                        string where = $"seed {seed}, {row[0].Start} m, lane {lane}";
                        Assert.That(!freeBefore[lane] || Near(free, lane), Is.True, "dodging: " + where);
                        Assert.That(!openBefore[lane] || Near(open, lane), Is.True, "after a jump: " + where);
                    }

                    full += free.Count(empty => empty) == 1 ? 1 : 0;
                    freeBefore = free;
                    openBefore = open;
                }
            }

            Assert.That(full, Is.GreaterThan(2000), "rows with a single empty lane still come often");
        }

        [Test]
        public void EveryLaneIsTheOnlyEmptyOneSometimes()
        {
            var only = new HashSet<int>();
            foreach (List<PlannedObstacle> row in Rows(Plan(5, 9f)).Where(row => row.Count == 2))
            {
                only.Add(Enumerable.Range(0, Lanes).Single(lane => row.All(item => item.Lane != lane)));
            }

            Assert.That(only, Is.EquivalentTo(new[] { 0, 1, 2 }));
        }

        [Test]
        public void ClearRoadIsAsLongAsPromised([Values(5f, 7f, 9f, 14f)] float speed)
        {
            float promised = Math.Max(9f, speed * 1.2f);
            for (uint seed = 1; seed <= 50; seed++)
            {
                List<List<PlannedObstacle>> rows = Rows(Plan(seed, speed)).ToList();
                Assert.That(rows[0][0].Start, Is.GreaterThanOrEqualTo(45f));
                for (int i = 1; i < rows.Count; i++)
                {
                    float clear = rows[i][0].Start - rows[i - 1].Max(item => item.End);
                    Assert.That(clear, Is.GreaterThanOrEqualTo(promised - 0.01f), $"seed {seed}, row {i}");
                }
            }
        }

        [Test]
        public void SameSeedGivesTheSameTrack()
        {
            Assert.That(Plan(42, 9f), Is.EqualTo(Plan(42, 9f)));
            Assert.That(Plan(42, 9f), Is.Not.EqualTo(Plan(43, 9f)));
        }

        [Test]
        public void LockedObstaclesDoNotCome([Values(0, 1, 2)] int tier)
        {
            int[] seen = Plan(new ObstacleTrack(Rules(), Kinds, 3), 7f, 300, tier).Select(item => item.Kind).Distinct().ToArray();
            Assert.That(seen, Is.EquivalentTo(Enumerable.Range(0, Kinds.Length).Where(i => Kinds[i].MinTier <= tier)));
        }

        [Test]
        public void RowsComeCloserAsTheDifficultyRises()
        {
            Assert.That(Rows(Plan(6, 9f)).Count(), Is.GreaterThan(Rows(Plan(6, 5f)).Count() * 1.2));
        }

        [Test]
        public void TwoLanesStayEmptyWhenTheRulesSaySo()
        {
            var rules = Rules();
            rules.MinFreeLanes = 2;
            Assert.That(Rows(Plan(new ObstacleTrack(rules, Kinds, 4), 9f, 200)).All(row => row.Count == 1), Is.True);
        }

        [Test]
        public void TracksWithOneLaneOrWithoutObstaclesStayEmpty()
        {
            var rules = Rules();
            rules.LaneCount = 1;
            Assert.That(Plan(new ObstacleTrack(rules, Kinds, 1), 9f, 50), Is.Empty);
            Assert.That(Plan(new ObstacleTrack(Rules(), new ObstacleKind[0], 1), 9f, 50), Is.Empty);
        }

        private static bool Near(bool[] lanes, int lane) =>
            Enumerable.Range(0, Lanes).Any(other => Math.Abs(other - lane) <= 1 && lanes[other]);

        private static IEnumerable<List<PlannedObstacle>> Rows(List<PlannedObstacle> obstacles) =>
            obstacles.GroupBy(item => item.Start).Select(row => row.ToList());

        private static TrackRules Rules() => new TrackRules
        {
            LaneCount = Lanes,
            SafeStart = 45f,
            MinGap = 9f,
            ReactionSeconds = 1.2f,
            Jitter = 0.35f,
            MinRowsPerTile = 1f,
            MaxRowsPerTile = 3f
        };

        private static List<PlannedObstacle> Plan(uint seed, float speed) =>
            Plan(new ObstacleTrack(Rules(), Kinds, seed), speed, 100);

        private static List<PlannedObstacle> Plan(ObstacleTrack track, float speed, int tiles, int tier = 2)
        {
            var all = new List<PlannedObstacle>();
            var tile = new List<PlannedObstacle>();
            for (int i = -1; i < tiles; i++)
            {
                track.Plan(i * Tile, Tile, speed, Math.Min(1f, (speed - 5f) / 4f), tier, tile);
                all.AddRange(tile);
            }

            return all;
        }
    }
}
