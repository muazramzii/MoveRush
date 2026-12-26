# MoveRush

An original three-lane arcade runner for the living room, with a webcam as the controller: run on the
spot, lean to change lanes, jump, crouch, and collect more coins than everyone else.

> **Not playable yet.** The project has never been opened in the Unity editor, so there are no scenes,
> no build and no screenshots. The rules, the movement recognition, the online client and the server
> are written and tested without the engine. [STATUS.md](Documentation/STATUS.md) says what is proven.

## What exists

| Part | State | Evidence |
| --- | --- | --- |
| Recognising movements, from calibration to run ([guide](Documentation/AI_MOTION_GUIDE.md)) | Tested with drawn poses | CI |
| Reading the BlazePose model ([check](tools/PoseCheck/README.md)) | Tested with a drawn figure and the real networks, outside Unity | CI for the reading, by hand for the networks |
| Playing Coin Sprint with a webcam on a local [test page](tools/Playtest/README.md) | Tested with a drawn figure instead of a webcam | By hand |
| Camera access, pose model inside Unity | Not started | — |
| Coin Sprint, the ranked mode ([rules](Documentation/COIN_SPRINT_RULES.md)) | Rules, real time and replay tested | CI |
| Online client ([API](Documentation/API_DOCUMENTATION.md)) | Tested against the running server, no screens | CI |
| Server with weekly challenge and leaderboards ([Docker](Documentation/DOCKER_DEPLOYMENT.md)) | Tested, runs locally, not public | CI |
| Keyboard runner in Unity ([details](PHASE2.md)) | Written, never run | Type check only |
| Art, animation, music, final interface | Not started | — |

## Controls

| Action | Keyboard | Body, planned |
| --- | --- | --- |
| Run | Automatic | March on the spot |
| Change lane | `A` / `D` or arrow keys | Lean or step to the side |
| Jump | `Space`, `W` or up | Small jump, or raise both hands to the head |
| Slide | `S` or down | Partial crouch |

Camera pictures and poses stay on the computer. They are not stored and not sent.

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

Everything without an engine reference, with Docker:

```powershell
docker run --rm -v "${PWD}:/repo" -w /repo/tools/SimulationTests mcr.microsoft.com/dotnet/sdk:8.0-alpine dotnet test
```

Tests that need Unity run in `Window > General > Test Runner > EditMode`. Results and limits:
[TESTING_REPORT.md](Documentation/TESTING_REPORT.md).

## Documents

[Status](Documentation/STATUS.md) ·
[Architecture](Documentation/ARCHITECTURE.md) ·
[Decisions](Documentation/DECISIONS.md) ·
[Known issues](Documentation/KNOWN_ISSUES.md) ·
[Security](Documentation/SECURITY_REPORT.md) ·
[Database](Documentation/DATABASE_ERD.md) ·
[Audit](Documentation/PROJECT_AUDIT.md) ·
[Contributing](Documentation/CONTRIBUTING.md) ·
[Changes](CHANGELOG.md) ·
[Third-party notices](THIRD_PARTY_NOTICES.md)

The repository has no licence yet, so all rights stay with the owner.
