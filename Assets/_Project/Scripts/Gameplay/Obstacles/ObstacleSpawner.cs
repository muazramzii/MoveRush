using System.Collections.Generic;
using MoveRush.Core.Config;
using MoveRush.Core.Services;
using MoveRush.Core.Utilities;
using MoveRush.Gameplay.Config;
using MoveRush.Gameplay.Pooling;
using MoveRush.Gameplay.Run;
using MoveRush.Gameplay.World;
using MoveRush.Simulation.Arcade;
using UnityEngine;

namespace MoveRush.Gameplay.Obstacles
{
    /// <summary>
    /// Puts the obstacles of <see cref="ObstacleTrack"/> on streamed tiles. The track decides what
    /// stands where, so that its rules can be tested without the editor. Density and the unlocked
    /// obstacles follow the distance and not the speed of the moment, which depends on the frame rate.
    /// </summary>
    [DisallowMultipleComponent]
    public class ObstacleSpawner : MonoBehaviour, IRunSystem
    {
        // Road before and after an obstacle that stays free of coins.
        private const float CoinMargin = 1.5f;

        [Header("Spawn Table")]
        [Tooltip("Obstacles that can be picked, each with its own weight and unlock tier.")]
        [SerializeField] private List<ObstacleDefinition> definitions = new List<ObstacleDefinition>();

        [Header("Configuration")]
        [Tooltip("Density and fairness tuning.")]
        [SerializeField] private RunnerConfig runnerConfig;

        private readonly List<ObstacleBase> prefabs = new List<ObstacleBase>(8);
        private readonly List<ObstacleKind> kinds = new List<ObstacleKind>(8);
        private readonly List<PlannedObstacle> planned = new List<PlannedObstacle>(8);
        private IConfigProvider configProvider;
        private IPoolService poolService;
        private IDifficultyService difficulty;
        private ObstacleTrack obstacleTrack;

        /// <summary>Resets before the world generator, which populates the opening tiles in its own reset.</summary>
        public int RunOrder => -5;

        /// <summary>Resolves services and prewarms one pool per obstacle prefab.</summary>
        private void Start()
        {
            ServiceLocator.TryGet(out configProvider);
            ServiceLocator.TryGet(out poolService);
            ServiceLocator.TryGet(out difficulty);

            if (runnerConfig == null)
            {
                Log.Error("ObstacleSpawner: assign the runner config.", this);
                enabled = false;
                return;
            }

            for (int i = 0; i < definitions.Count; i++)
            {
                ObstacleDefinition definition = definitions[i];
                if (definition == null || definition.Prefab == null)
                {
                    continue;
                }

                ObstacleBase prefab = definition.Prefab;
                prefabs.Add(prefab);
                kinds.Add(new ObstacleKind(
                    prefab.LengthMeters,
                    definition.Weight,
                    definition.MinTier,
                    prefab.Avoidance != ObstacleAvoidance.Dodge));
                poolService?.Prewarm(prefab, runnerConfig.ObstaclePrewarmCount);
            }
        }

        /// <inheritdoc />
        public void OnRunReset(uint seed)
        {
            planned.Clear();
            TrackConfig track = configProvider?.Track;
            obstacleTrack = track != null && runnerConfig != null
                ? new ObstacleTrack(GetRules(track), kinds, seed)
                : null;
        }

        /// <inheritdoc />
        public void OnRunEnded()
        {
        }

        /// <summary>Places the obstacles of a freshly streamed tile.</summary>
        /// <param name="tile">Tile being populated.</param>
        /// <param name="tileRunDistance">Distance into the run at which the tile begins.</param>
        public void Populate(RoadTile tile, float tileRunDistance)
        {
            if (tile == null || obstacleTrack == null)
            {
                return;
            }

            // A long obstacle of the tile before may reach into this one.
            ReserveRoad(tile, tileRunDistance);

            // The gap after the last row ends on the next tile, where the run may be faster already.
            float speed = difficulty?.GetPlannedSpeed(tileRunDistance + (tile.Length * 2f)) ?? 0f;
            float intensity = difficulty?.GetPlannedIntensity(tileRunDistance) ?? 0f;
            int tier = difficulty?.GetPlannedTier(tileRunDistance) ?? 0;
            obstacleTrack.Plan(tileRunDistance, tile.Length, speed, intensity, tier, planned);

            for (int i = 0; i < planned.Count; i++)
            {
                Place(tile, planned[i], tile.StartZ + planned[i].Middle - tileRunDistance);
            }

            ReserveRoad(tile, tileRunDistance);
        }

        private TrackRules GetRules(TrackConfig track)
        {
            return new TrackRules
            {
                LaneCount = track.LaneCount,
                MinFreeLanes = runnerConfig.MinFreeLanes,
                SafeStart = runnerConfig.SafeStartDistance,
                MinGap = runnerConfig.MinObstacleGap,
                ReactionSeconds = runnerConfig.MinReactionSeconds,
                Jitter = runnerConfig.RowSpacingJitter,
                MinRowsPerTile = runnerConfig.MinRowsPerTile,
                MaxRowsPerTile = runnerConfig.MaxRowsPerTile
            };
        }

        private void Place(RoadTile tile, PlannedObstacle item, float z)
        {
            ObstacleBase obstacle = poolService?.Rent(prefabs[item.Kind]);
            if (obstacle == null)
            {
                return;
            }

            TrackConfig track = configProvider.Track;
            obstacle.transform.SetParent(tile.ContentRoot, false);
            obstacle.transform.position = new Vector3(track.GetLaneOffset(item.Lane), track.GroundHeight, z);
            obstacle.transform.rotation = Quaternion.identity;
            tile.AddContent(obstacle);
        }

        private void ReserveRoad(RoadTile tile, float tileRunDistance)
        {
            float origin = tile.StartZ - tileRunDistance;
            for (int i = 0; i < planned.Count; i++)
            {
                tile.ReserveLane(
                    planned[i].Lane,
                    origin + planned[i].Start - CoinMargin,
                    origin + planned[i].End + CoinMargin);
            }
        }
    }
}
