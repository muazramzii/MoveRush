# MoveRush

An original three-lane arcade runner for the living room, with a webcam as the controller: run on the
spot, lean to change lanes, jump, crouch, and collect more coins than everyone else.

![The runner between two obstacles](Documentation/images/run.jpg)

The game runs in the browser. It has eight Malaysian worlds, three runners and original music, and is still under construction.
[STATUS.md](Documentation/STATUS.md) says what is proven and what is not.

| | |
| --- | --- |
| ![Choosing a runner, a skin tone and something for the head](Documentation/images/runners.jpg) | ![Choosing between the worlds](Documentation/images/worlds.jpg) |

![All eight worlds during a run: rice fields, a village, a city at dusk, old shops by a river, a beach, a forest, painted streets and a river](Documentation/images/places.jpg)

## Play

With [Node.js](https://nodejs.org) 22.12 or later:

```powershell
npm --prefix web ci
npm --prefix web run dev
```

Then open <http://localhost:5180> in Chrome or Edge. The first start fetches the pose model from Google, 6 MB.
[With Docker](Documentation/DOCKER_DEPLOYMENT.md) nothing else has to be installed.

The first time, the game sets up the camera with you in three steps: clear a space, stand inside the outline 2 to 3
metres from the webcam, and try every movement while the runner shows it. A run starts when you hold up both hands.
After that the game only measures you. **The camera pictures stay in the browser. Nothing is recorded or sent.**

| Action | Body | Keyboard |
| --- | --- | --- |
| Change lane | Lean, or step to the side | Left and right, `A` and `D` |
| Jump | Small jump, or raise both hands | Up, `W` or `Space` |
| Duck | Squat for as long as the gate lasts | Hold down or `S` |
| Pause | Leave the picture | `Esc` or `P` |

| Way to play | Ends with |
| --- | --- |
| Endless | The first hit. It begins gently, one movement at a time, and gets faster little by little |
| 60 or 120 seconds | The first hit or the time |
| Training | Twelve obstacles, with words that say what to do. A hit does not end it and nothing is counted |
| Challenge of the week | The first hit or two minutes. Everybody has the same course, and the server counts again |

Forty coins in one run earn the stamp of a world. Two, four and all eight stamps open new clothes for the runners.
Everything else is open from the start.

Settings has the sensitivity, which can be tried in front of the camera, a switch for mirrored cameras, and less
movement on the screen.

## What exists

| Part | State | Evidence |
| --- | --- | --- |
| Recognising movements, from calibration to run ([guide](Documentation/AI_MOTION_GUIDE.md)) | Tested with drawn poses | CI |
| Reading the BlazePose model ([check](tools/PoseCheck/README.md)) | Tested with a drawn figure and the real networks, outside Unity | CI for the reading, by hand for the networks |
| The game in the browser, with camera and 3D picture ([more](web/README.md)) | Tested with a drawn figure instead of a person | CI, speed by hand ([numbers](Documentation/POSE_BENCHMARK.md)) |
| Camera access, pose model inside Unity | Not started | — |
| Coin Sprint, the ranked mode ([rules](Documentation/COIN_SPRINT_RULES.md)) | Rules, real time and replay tested | CI |
| Weekly challenge in the browser, with accounts and leaderboards ([API](Documentation/API_DOCUMENTATION.md#browser-client)) | Tested in Chrome through the Docker stack | CI |
| Online client for Unity ([API](Documentation/API_DOCUMENTATION.md#game-client)) | Tested against the running server, no screens | CI |
| Server with weekly challenge and leaderboards ([Docker](Documentation/DOCKER_DEPLOYMENT.md)) | Tested, runs locally, not public | CI |
| Keyboard runner in Unity ([details](PHASE2.md)) | Written, never run | Type check only |
| Eight Malaysian worlds, from rice fields to a river in Sarawak ([how they are made](web/README.md#a-world)) | Played, measured at 60 pictures a second in 1080p | CI for layout and course, by hand for looks and speed |
| Original music and sounds in the browser ([how they are made](Documentation/SOUND.md)) | Measured, not judged by ear | CI |
| Stamps, clothes that they open, and the celebration at the finish ([why](Documentation/DECISIONS.md)) | Played | CI |
| Endless, timed and training runs ([rules](web/README.md#a-way-to-play)) | Every course tested to be passable, training played by a drawn figure that follows the words | CI |

## Open it in Unity

1. Open the folder with Unity 6000.0.58f2 or a later 6000.0 patch. Earlier 6000.0 releases are affected
   by CVE-2025-59489. If a package version is not found, let the Package Manager pick the one that
   belongs to your editor.
2. Create the pipeline assets with `Assets > Create > Rendering > URP Asset (with Universal Renderer)`
   in `Assets/_Project/Settings`, and assign them under `Project Settings > Graphics` and `Quality`.
3. Run `Window > TextMeshPro > Import TMP Essential Resources`.
4. Run `MoveRush > Setup > Run Phase 1 Setup`, then `Run Phase 2 Setup`. They create the scenes,
   prefabs and config assets.
5. Press Play. It always starts from the Bootstrap scene.

These steps come from the code and have not been tried.

## Local server

Optional. With Docker installed:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/server.ps1 init
```

```powershell
powershell -ExecutionPolicy Bypass -File scripts/server.ps1 up
```

## Tests

The browser game:

```powershell
npm --prefix web test
npm --prefix web run build
npm --prefix web run e2e
```

The C# code without an engine reference, with Docker:

```powershell
docker run --rm -v "${PWD}:/repo" -w /repo/tools/SimulationTests mcr.microsoft.com/dotnet/sdk:8.0-alpine dotnet test
```

Tests that need Unity run in `Window > General > Test Runner > EditMode`. Results and limits:
[TESTING_REPORT.md](Documentation/TESTING_REPORT.md).

## Documents

[Status](Documentation/STATUS.md) ·
[Architecture](Documentation/ARCHITECTURE.md) ·
[Decisions](Documentation/DECISIONS.md) ·
[Pose models](Documentation/POSE_BENCHMARK.md) ·
[Known issues](Documentation/KNOWN_ISSUES.md) ·
[Security](Documentation/SECURITY_REPORT.md) ·
[Database](Documentation/DATABASE_ERD.md) ·
[Audit](Documentation/PROJECT_AUDIT.md) ·
[Contributing](Documentation/CONTRIBUTING.md) ·
[Runner study](Documentation/design/runner-genre-study.md) ·
[Assets](Documentation/assets/ASSET_REGISTER.md) ·
[Changes](CHANGELOG.md) ·
[Third-party notices](THIRD_PARTY_NOTICES.md)

The repository has no licence yet, so all rights stay with the owner.
