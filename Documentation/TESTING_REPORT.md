# Testing report

State on 28 December 2026. Nothing here was tested in Unity. One person has played in front of a real camera
([what they found](STATUS.md#the-first-player)); every number below comes from a drawn figure. The newest
runs are on the [Actions page](https://github.com/muazramzii/MoveRush/actions). Those of the C# part at `f50d46c`: [rules-ci](https://github.com/muazramzii/MoveRush/actions/runs/51889073271), [backend-ci](https://github.com/muazramzii/MoveRush/actions/runs/51889073204),
[security](https://github.com/muazramzii/MoveRush/actions/runs/51889073260). The Docker stack did not change since its last run at `405215c`:
[compose-smoke](https://github.com/muazramzii/MoveRush/actions/runs/51812605661).

| Suite | Tests | Result | Runs in |
| --- | --- | --- | --- |
| Browser game: rules, recognition, runs of every kind, worlds, runners, sound, stamps, storage, accounts, waiting runs, steps, places, quick ducks, swipes | 468 | Passed | `web-ci` |
| Browser game in Chrome: crash and result, 20 restarts, camera setup and run, refused camera, privacy, worlds, runners, training, timed runs, stamps, sound, full screen, steps to the side, a duck right after a step, from run to run by hand, an empty room, the first result without a stop of the camera, both languages from phone to 4K | 24 scenarios | Passed | `web-ci` without, by hand with a graphics card |
| Ranked runs in Chrome: new account, keys and drawn camera, lost connection, board, deleted account, server away | 3 scenarios | Passed | `compose-smoke` through the Docker stack |
| 15 minutes of runs with the drawn camera ([numbers](POSE_BENCHMARK.md#a-quarter-of-an-hour)) | 94 runs | Passed at the second try, [the first had a dip](POSE_BENCHMARK.md#a-quarter-of-an-hour) | By hand |
| Motion | 507 | Passed | `rules-ci` |
| Real pose networks with a drawn figure ([PoseCheck](../tools/PoseCheck/README.md)) | 25 scenarios | Passed | By hand |
| The same with a second figure in front, 0.6 to 2.4 times as large as the player | 42 tries | Passed | By hand |
| The same, 2.5 to 3 times as large | 4 tries | **3 failed** ([known issue](KNOWN_ISSUES.md)) | By hand |
| Network client | 107 | Passed | `rules-ci` |
| Network client against the running server | 3 | Passed | `compose-smoke` |
| Coin Sprint, arcade track, score and game states | 114 | Passed | `rules-ci` |
| Server against PostgreSQL | 156 | Passed | `backend-ci` |
| Docker stack: health, a ranked run, restart, backup, restore | Script | Passed | `compose-smoke` |
| EditMode tests that need Unity | — | **Never run** | Editor |
| PlayMode, Windows build | — | **Do not exist** | Editor |

One more test is skipped on purpose. It writes the stored Coin Sprint runs and is started by hand.

## Commands

```powershell
docker run --rm -v "${PWD}:/repo" -w /repo/tools/SimulationTests mcr.microsoft.com/dotnet/sdk:8.0-alpine dotnet test
```

```powershell
cd web; npm ci; npm test; npm run build; npm run e2e
```

The server and the stack: [DOCKER_DEPLOYMENT.md](DOCKER_DEPLOYMENT.md). The client against a running
server: [API_DOCUMENTATION.md](API_DOCUMENTATION.md#game-client).

## Checks on the tests

Faults were put into the code on purpose to see whether a test fails. Faults that went unnoticed led to
new tests or to the removal of code that did nothing.

| Part | Faults |
| --- | --- |
| Motion | 22 |
| Network client | 27 |
| Way from the camera to the run | 33 |
| Reading the pose model, steps and advice | 29 |
| Somebody in front of the player | 26 |
| Raised hands instead of a jump | 37 |
| Running on during a jump or a crouch | 20 |
| Lanes by position | 32 |
| Arcade track | 20 |

## What the numbers do not say

Movements in the motion tests are drawn, and people are less tidy. The delays in
[AI_MOTION_GUIDE.md](AI_MOTION_GUIDE.md) leave out the camera, the pose model and the display.

The pose networks saw a drawn figure in a drawn room. It has one body shape, one set of clothes and even
light. `rules-ci` builds PoseCheck but does not run it, because the models are not in the repository.
