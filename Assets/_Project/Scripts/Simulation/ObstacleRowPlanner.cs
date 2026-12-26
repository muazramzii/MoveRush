using System;

namespace MoveRush.Simulation
{
    /// <summary>
    /// Decides where along the run the next obstacle row goes. Spacing is carried across tile
    /// seams, so density follows the difficulty ramp instead of being capped by how many rows
    /// happen to fit on one tile, and it is bounded by reaction time as well as by distance.
    /// </summary>
    public sealed class ObstacleRowPlanner
    {
        /// <summary>
        /// Rows begin at least this far from both ends of a tile. A long obstacle may still reach
        /// into the next tile.
        /// </summary>
        public const float TileEdgeMargin = 2f;

        private float nextRowDistance;

        /// <summary>Restarts planning for a new run.</summary>
        /// <param name="safeStartDistance">Metres at the start of the run that stay empty.</param>
        public void Reset(float safeStartDistance)
        {
            nextRowDistance = Math.Max(0f, safeStartDistance);
        }

        /// <summary>
        /// Spacing between two rows. The tightest of the density target may never undercut the
        /// distance floor or the time the player needs to read and answer the next row.
        /// </summary>
        /// <param name="tileLength">Length of one tile in metres.</param>
        /// <param name="rowsPerTile">Density target for the current difficulty.</param>
        /// <param name="minGap">Distance floor in metres.</param>
        /// <param name="speed">Current forward speed in metres per second.</param>
        /// <param name="minReactionSeconds">Seconds the player must be given per row.</param>
        /// <returns>Spacing in metres, or infinity when no rows are wanted.</returns>
        public static float GetSpacing(
            float tileLength, float rowsPerTile, float minGap, float speed, float minReactionSeconds)
        {
            if (rowsPerTile <= 0f)
            {
                return float.PositiveInfinity;
            }

            return Math.Max(tileLength / rowsPerTile, Math.Max(minGap, speed * minReactionSeconds));
        }

        /// <summary>Returns the next row when it falls on the given tile.</summary>
        /// <param name="tileStart">Distance into the run at which the tile begins.</param>
        /// <param name="tileLength">Length of the tile in metres.</param>
        /// <param name="offset">Position of the row measured from the start of the tile.</param>
        /// <returns>True when a row belongs on this tile.</returns>
        public bool TryGetRow(float tileStart, float tileLength, out float offset)
        {
            float first = Math.Max(nextRowDistance, tileStart + TileEdgeMargin);
            offset = first - tileStart;

            if (first > tileStart + tileLength - TileEdgeMargin)
            {
                return false;
            }

            nextRowDistance = first;
            return true;
        }

        /// <summary>Moves past the row that was just placed.</summary>
        /// <param name="spacing">Clear road wanted before the next row.</param>
        /// <param name="rowLength">Length of the longest obstacle, from the place where the row begins.</param>
        public void Advance(float spacing, float rowLength)
        {
            nextRowDistance += Math.Max(1f, spacing) + Math.Max(0f, rowLength);
        }
    }
}
