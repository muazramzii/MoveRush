# Project audit — 25 December 2026

Baseline: `main` at `3ea87df`, clean working tree, 135 tracked files.

## Environment

| Item | Found |
| --- | --- |
| Unity Hub / Editor / licence | **Not installed** |
| Blender, FFmpeg | Not installed |
| C# compiler | Roslyn 4.13 from Visual Studio 2022 Community |
| .NET SDK | Not installed on the host; used through the official container image |
| Docker | 29.7.2 with Compose 5.5.0 |
| Python / Node | 3.12.10 / 22.14.0 |
| Machine | i5-11400H, 24 GB RAM, GTX 1650 Max-Q, built-in HD webcam |

## Repository

- One merged pull request, one closed issue, no tags, no releases, no workflows.
- No `.unity`, `.prefab`, `.asset`, `.meta`, model, texture or audio file is tracked.
- `ProjectSettings/` holds only `ProjectVersion.txt`; there is no package lock.
- The project has never been imported by an editor, so nothing here has been played.

## Compile check

All assemblies were compiled with Roslyn as C# 9, one assembly at a time, with the references their
`.asmdef` files declare, against hand-written signature stubs for the Unity API. Result: 0 errors in
Core, Managers, Gameplay, Player, Editor and the EditMode tests. Every serialised field name the
editor tools write to also exists on its target.

This proves the project's own types agree with each other. It does **not** prove the Unity API calls
are correct, because the stubs were written from knowledge of that API and not from the editor.

## Defects found

| # | Defect | Effect | State |
| --- | --- | --- | --- |
| 1 | `RunDirector` treated `Paused -> Gameplay` as a new run | Resuming reset coins, distance and the track | Fixed |
| 2 | Score used the live combo, which the fatal hit had just reset | The combo bonus never reached the final score | Fixed |
| 3 | Row count was capped by `floor(16 m / 9 m) = 1` per tile | Density never rose with difficulty | Fixed |
| 4 | Editor pinned to 6000.0.32f1 | Affected by [CVE-2025-59489](https://unity.com/security/sept-2025-01) | Pin moved to 6000.0.58f2, unopened |
| 5 | Spawners use the global `UnityEngine.Random` | Runs cannot be reproduced, so they cannot be ranked | Fixed: every run has a seed, and obstacles, coins and tiles follow from it |
| 6 | Only one free lane per row is guaranteed, not a reachable path between rows | A row can demand a two-lane move | Fixed: `ObstacleTrack` keeps the next free lane at most one lane away |
| 7 | Obstacles test for a hit only when the trigger is entered | Landing or standing up inside a hazard is not punished | Fixed, not yet run in the editor |
| 8 | README reported unrun phases as done | Misleading status | Fixed |

## Corrective plan

1. Repair defects that can be proven without the editor, and test them for real in CI.
2. Build the deterministic run rules, the server and the motion detectors as engine-free code.
3. Install a patched editor, import, generate and commit scenes, prefabs, assets and `.meta` files.
4. Only then continue with art, interface, audio and the Windows build.
