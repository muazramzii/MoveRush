# MoveRush in the browser

## How a movement gets to the screen

```mermaid
flowchart LR
    CAM[Webcam] -->|newest picture only| WORKER[Pose model in a worker]
    WORKER -->|ten joints and the time of the picture| MOTION[Recognition]
    MOTION -->|command| RUN[Run, 50 steps a second]
    KEYS[Keyboard] -->|command| RUN
    RUN --> VIEW[3D picture, as fast as the display]
```

- The model gets one picture at a time. While it works, newer pictures replace each other, so a slow computer sees
  less often but never late. Poses older than the limit in `settings.ts` are thrown away.
- The run counts in whole numbers and fixed steps. It gives the same result on every computer and on the server.
- The picture reads the run and never changes it.

| Folder | Holds |
| --- | --- |
| `src/pose` | Camera, worker with the model, measurements |
| `src/motion` | Calibration, movements, somebody in front of the player, the way from the camera to the run |
| `src/sim` | Course, rules, trace of commands. The same as `Simulation` in C# and `simulation` on the server |
| `src/online` | Account, ranked runs and leaderboards |
| `src/game` | Phases of a game, settings in the browser |
| `src/view` | Character, track, obstacles, effects, picture quality |
| `src/ui` | Screens, texts in Malay and English |
| `e2e` | Browser tests with a drawn person as the camera |

## A release

1. Set the version in `package.json` with `npm version --no-git-tag-version 1.2.3`, and turn "Unreleased" in
   [CHANGELOG.md](../CHANGELOG.md) into an entry for it.
2. After the merge, tag that commit of `main` with `v1.2.3` and push the tag.
3. `release` tests and packs the game and makes a **draft** with a zip and its checksum.
4. Try the zip in front of a real camera, then publish the draft on GitHub.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the game on port 5180 and follows changes |
| `npm run build` | Checks the types and writes `dist` |
| `npm test` | Rules, recognition and game without a browser |
| `npm run e2e` | Plays in the installed Chrome. Add names from `e2e/scenarios.mjs` to run only those |
| `npm run e2e -- --cpu` | The same without the graphics card, as in CI. It does not judge the speed |
| `npm run e2e -- longSession` | A quarter of an hour of runs |

Settings, "Show technical measurements", puts the numbers of the running game on the screen. `H` then shows the
hitboxes.
