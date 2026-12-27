# MoveRush

An original three-lane arcade runner for the living room, with a webcam as the controller: run on the
spot, lean or step aside to change lanes, jump, crouch, and collect more coins than everyone else.

![A run through Coastal Rush, with palms on the left and the sea on the right](Documentation/images/run.jpg)

The game runs in the browser, on a laptop that is connected to a television. It has eight Malaysian worlds, three
runners and original music, in Malay and English. **It was tested with a drawn figure in front of a drawn camera
and by one person, not yet by more** ([what is proven](Documentation/STATUS.md)). There is no public server and no published release.

| | |
| --- | --- |
| ![The home screen](Documentation/images/home.jpg) | ![The third step of the camera setup, with a drawn player: the runner shows the movement](Documentation/images/setup.jpg) |
| ![Choosing between the worlds](Documentation/images/worlds.jpg) | ![Choosing a runner, clothes, a skin tone and something for the head](Documentation/images/runners.jpg) |
| ![The end of a run that earned a stamp](Documentation/images/result.jpg) | ![The leaderboard of the week. The names and numbers were made up for this picture](Documentation/images/board.jpg) |
| ![The settings](Documentation/images/settings.jpg) | ![The moment of a hit](Documentation/images/hit.jpg) |

![All eight worlds during a run: rice fields, a village, a city at dusk, old shops by a river, a beach, a forest, a street by the harbour and a river](Documentation/images/places.jpg)

## Play

With [Node.js](https://nodejs.org) 22.12 or later:

```powershell
npm --prefix web ci
npm --prefix web run dev
```

Then open <http://localhost:5180> in Chrome or Edge. The first start fetches the pose model from Google, 6 MB.
[With Docker](Documentation/DOCKER_DEPLOYMENT.md) nothing else has to be installed. For a television, a webcam and what
to do when something is wrong, see [Playing on a television](Documentation/TV_SETUP.md).

The first time, the game sets up the camera with you in three steps: clear a space, stand inside the outline 2 to 3
metres from the webcam, and try every movement while the runner shows it. A run starts when you hold up both hands.
During a run a corner shows you between two lines: left, middle and right. The place in which you are lights up, and the
runner is in the same lane. Below it stands every movement that the game saw. **The camera pictures stay in the browser.
Nothing is recorded or sent.**

![A training run. The corner shows a drawn player who ducks in the middle of two lines, and names the movement](Documentation/images/camera.jpg)

| Action | Body | Keyboard |
| --- | --- | --- |
| Change lane | Step across a line, or lean across it, and stay there | Left and right, `A` and `D` |
| Jump | Small jump, or raise both hands | Up, `W` or `Space` |
| Duck | Bend the knees or the back for as long as the gate lasts | Hold down or `S` |
| Pause | Leave the picture | `Esc` or `P` |
| Play again, press the marked button | Hold up both hands | `Enter` |
| Mark another button or world | Swipe one hand to a side | Arrow keys |
| Full screen, sound | | `F`, `M` |

![Choosing a world by hand. The corner shows a drawn player and says what a swipe and raised hands do](Documentation/images/hands.jpg)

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

## How it works

```mermaid
flowchart LR
    CAM[Webcam] --> POSE[Pose model<br>in a worker]
    POSE --> MOVE[Movements<br>measured against the body of the player]
    KEYS[Keyboard] --> RUN
    MOVE --> RUN[Run<br>50 steps a second]
    RUN --> VIEW[3D picture<br>and sound]
    RUN -. only the challenge of the week .-> API[Server<br>replays the run]
    API --> DB[(PostgreSQL)]
```

Everything up to the picture happens in the browser. The server gets the commands of a run, plays them again on its own
copy of the course and counts itself. More: [the browser game](web/README.md) and [Architecture](Documentation/ARCHITECTURE.md).

| Part | Made with |
| --- | --- |
| Browser game | TypeScript, three.js, MediaPipe Pose Landmarker Lite, Vite. Figures, worlds, music and sounds are made by the code of this repository |
| Server | Python, FastAPI, PostgreSQL, Docker |
| Unity project, waiting for an editor | Unity 6, URP, C# |

## How fast it is

One laptop with an Intel i5-11400H and a GTX 1650 Max-Q, Windows 11, Chrome 159, 1920 × 1080, 26 December 2026. The
player was drawn.

| | Measured |
| --- | --- |
| Poses a second | 30, as many as the camera gives |
| Pictures a second | 60. 95 of 100 took 18 ms or less |
| From the camera picture to the drawn answer | 18 ms in the middle, 36 ms or less for 95 of 100. **The camera and the television add their own delay, which was not measured** |
| Movements recognised | 32 of 32, none added |

The same laptop on its small Intel chip keeps 60 pictures a second at low quality. How this was measured, and how other
models did: [Choosing the pose model](Documentation/POSE_BENCHMARK.md).

| Tried on | Result |
| --- | --- |
| Windows 11, Chrome 159, with a graphics card and with an Intel chip | Works |
| Linux without a graphics card, Chrome, on GitHub | Works. The picture is slow there |
| Edge, Firefox, Safari, macOS, phones with a camera, television sets | Not tried. Only the size of phones and of a 4K screen was checked |

## Privacy

- The camera starts after a click and the question of the browser, and goes off with the main menu.
- Pictures and body points stay in the memory of the page. Nothing is recorded, stored or sent.
- Records, stamps and settings stay in the browser.
- Only who joins the challenge of the week has an account: a user name, a display name and a password, no email address.
  It can be deleted in the game. The server gets the commands of a run and never a picture.

More in the [security report](Documentation/SECURITY_REPORT.md).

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

[Television](Documentation/TV_SETUP.md) ·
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

## What is missing

- Nobody has played in front of a real camera for the tests, and nobody has judged the music by ear. The limits for the
  movements may need tuning with people.
- The Unity version has never been opened in an editor.
- There is no public server, so everybody who wants the challenge of the week runs [their own](Documentation/DOCKER_DEPLOYMENT.md).

The whole list: [Known issues](Documentation/KNOWN_ISSUES.md). Releases appear on the
[release page](https://github.com/muazramzii/MoveRush/releases) once the owner publishes one.

## Licence

The repository has no licence yet, so all rights stay with the owner. Software by others keeps its own licences, listed
in the [third-party notices](THIRD_PARTY_NOTICES.md).
