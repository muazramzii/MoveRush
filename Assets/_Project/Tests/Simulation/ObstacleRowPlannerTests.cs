using System.Collections.Generic;
using MoveRush.Simulation;
using NUnit.Framework;

namespace MoveRush.Tests.Simulation
{
    /// <summary>
    /// Covers obstacle spacing. The previous per-tile maths could only ever fit one row on a 20 m
    /// tile, so the run never got denser no matter what the difficulty asked for.
    /// </summary>
    public class ObstacleRowPlannerTests
    {
        private const float TileLength = 20f;
        private const float MinGap = 9f;
        private const float Reaction = 1.2f;

        [Test]
        public void Rows_GetDenserAsTheRunSpeedsUp()
        {
            int slow = PlaceRows(1f, 5f, 100).Count;
            int fast = PlaceRows(3f, 9f, 100).Count;

            Assert.Greater(fast, slow);
        }

        [Test]
        public void Rows_KeepTheSafeStartEmpty()
        {
            Assert.GreaterOrEqual(PlaceRows(3f, 9f, 20)[0], 45f);
        }

        /// <summary>The gap has to hold across tile seams, where the old maths ignored it.</summary>
        [Test]
        [TestCase(1f, 5f)]
        [TestCase(2f, 7f)]
        [TestCase(3f, 9f)]
        [TestCase(6f, 14f)]
        public void Rows_AlwaysLeaveTimeToReact(float rowsPerTile, float speed)
        {
            List<float> rows = PlaceRows(rowsPerTile, speed, 200);

            for (int i = 1; i < rows.Count; i++)
            {
                float gap = rows[i] - rows[i - 1];
                Assert.GreaterOrEqual(gap + 0.01f, MinGap);
                Assert.GreaterOrEqual((gap + 0.01f) / speed, Reaction);
            }
        }

        [Test]
        public void Rows_StayInsideTheTileMargins()
        {
            foreach (float row in PlaceRows(3f, 9f, 200))
            {
                float local = row % TileLength;
                Assert.GreaterOrEqual(local + 0.01f, ObstacleRowPlanner.TileEdgeMargin);
                Assert.LessOrEqual(local - 0.01f, TileLength - ObstacleRowPlanner.TileEdgeMargin);
            }
        }

        [Test]
        public void Spacing_IsInfiniteWhenNoRowsAreWanted()
        {
            Assert.IsTrue(float.IsPositiveInfinity(
                ObstacleRowPlanner.GetSpacing(TileLength, 0f, MinGap, 5f, Reaction)));
        }

        /// <summary>A retry must plan exactly like the first run did.</summary>
        [Test]
        public void Reset_RestoresTheOpeningState()
        {
            ObstacleRowPlanner planner = new ObstacleRowPlanner();
            planner.Reset(45f);
            planner.TryGetRow(40f, TileLength, out float first);
            planner.Advance(20f, 2f);

            planner.Reset(45f);
            Assert.IsTrue(planner.TryGetRow(40f, TileLength, out float again));
            Assert.AreEqual(first, again);
        }

        private static List<float> PlaceRows(float rowsPerTile, float speed, int tiles)
        {
            ObstacleRowPlanner planner = new ObstacleRowPlanner();
            planner.Reset(45f);
            List<float> rows = new List<float>();
            float spacing = ObstacleRowPlanner.GetSpacing(TileLength, rowsPerTile, MinGap, speed, Reaction);

            for (int tile = 0; tile < tiles; tile++)
            {
                float start = tile * TileLength;
                while (planner.TryGetRow(start, TileLength, out float offset))
                {
                    rows.Add(start + offset);
                    planner.Advance(spacing, 0f);
                }
            }

            return rows;
        }
    }
}
