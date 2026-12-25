# MoveRush

Unity 6 LTS · URP · C# · Input System · Cinemachine · TextMeshPro

An original three-lane arcade runner meant to be played in a living room with a webcam as the
controller. Run, feel the beat, own the leaderboard.

> **Current state: source only, not yet playable.** The project has never been opened in the Unity
> Editor, so there are no scenes, prefabs or builds in this repository. Engine-independent rules are
> tested in CI. [Documentation/STATUS.md](Documentation/STATUS.md) lists what is verified and what
> is not.

| Area | Written | Verified |
| --- | --- | --- |
| Foundation: state machine, boot flow, JSON save, config assets | Yes | Type-checked against API stubs only |
| Keyboard runner: lanes, jump, slide, coins, obstacles, pooling, camera ([PHASE2.md](PHASE2.md)) | Yes | Type-checked against API stubs only |
| Engine-free rules in `MoveRush.Simulation` | Yes | Tests run in CI |
| Ranked backend: accounts, weekly challenge, replay check, leaderboards ([API](Documentation/API_DOCUMENTATION.md)) | Yes | Tested against PostgreSQL and as a running Docker stack |
| Online client: sign-in, ranked runs, waiting list for lost connections, leaderboards | Yes | Tested in CI, also against the running server. No screen uses it yet |
| Recognition of leaning, jumping, crouching and marching, from calibration to run ([guide](Documentation/AI_MOTION_GUIDE.md)) | Rules only | Tested with drawn poses in CI. No camera or pose model yet |
| Webcam connection, original art, audio, production interface | No | — |

## Foundation

The foundation covers the folder structure, the application state machine, the boot flow, a JSON
save system and the configuration assets.

> Phase 2 appended `Gameplay`, `Paused` and `GameOver` to `GameState`, moved the transition table
> into `GameStateTransitions`, and added a fourth required config (`TrackConfig`) plus a `Game`
> scene. Everything below still describes the foundation those changes build on.

---

## First-time setup

1. Open the folder `MoveRush` with Unity 6000.0.58f2 or a later 6000.0 patch via Unity Hub. Earlier
   6000.0 releases are affected by CVE-2025-59489 and must not be used for builds. The package manifest
   pulls URP, Input System and Cinemachine on first import. TextMeshPro is not a separate
   package in Unity 6 — it ships inside `com.unity.ugui` 2.0.0, which is already listed.
   If your editor is a different 6000.0 patch and a package version fails to resolve, open
   Package Manager and let it upgrade the entry to the version bundled with your editor.
2. **Create the URP pipeline assets** (a manual step, the URP wizard owns these files):
   `Assets > Create > Rendering > URP Asset (with Universal Renderer)`, save both assets into
   `Assets/_Project/Settings`, then assign the pipeline asset in
   `Project Settings > Graphics > Default Render Pipeline` and in `Project Settings > Quality`.
3. Run `MoveRush > Setup > Run Phase 1 Setup` from the menu bar. This creates the three config
   assets, generates the Bootstrap, Splash and MainMenu scenes, wires the persistent service
   hierarchy and writes the build settings with Bootstrap at index 0.
4. Press Play. `MoveRush > Setup > Always Start From Bootstrap` is on by default, so play mode
   always enters through the bootstrapper regardless of the scene you have open.

Expected console output on a clean run:

```text
[MoveRush] SaveManager initialised. Profile: <persistentDataPath>/moverush.save.json
[MoveRush] AudioManager initialised.
[MoveRush] SceneLoader initialised.
[MoveRush] UIManager initialised.
[MoveRush] GameManager initialised in state Boot.
[MoveRush] Bootstrap: all services are ready.
[MoveRush] GameManager: Boot -> Loading.
[MoveRush] GameManager: Loading -> Splash.
[MoveRush] GameManager: Splash -> Loading.
[MoveRush] GameManager: Loading -> MainMenu.
```

---

## Local backend

Optional; the game is meant to work without it. With Docker installed:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/server.ps1 init
powershell -ExecutionPolicy Bypass -File scripts/server.ps1 up
```

See [Documentation/DOCKER_DEPLOYMENT.md](Documentation/DOCKER_DEPLOYMENT.md).

---

## Tests

Rules without engine dependencies run anywhere the .NET 8 SDK or Docker is available:

```powershell
docker run --rm -v "${PWD}:/repo" -w /repo/tools/SimulationTests mcr.microsoft.com/dotnet/sdk:8.0-alpine dotnet test
```

The same files are picked up by the Unity Test Runner. EditMode tests that need the engine live in `Assets/_Project/Tests/EditMode` and run through
`Window > General > Test Runner > EditMode > Run All`. The assembly is editor-only and guarded by
`UNITY_INCLUDE_TESTS`, so it never reaches a player build.

The suite covers the classes that carry rules rather than runtime behaviour: the state transition
table, track geometry, the progression curve and profile guards, the save envelope round trip, the
score and difficulty formulas, the four coin patterns, the object pool lifecycle, the service
locator and the event bus.

Config assets expose read-only properties over private serialised fields, so tests build their
scenarios through `TestConfigBuilder`, which writes those backing fields by reflection — the same
thing the inspector does. That keeps the production API free of setters that exist only for tests.

Not covered: MonoBehaviour integration, scene streaming and anything needing a live play session.
Those belong in a PlayMode suite, which is a separate piece of work.

## Architecture

```text
Bootstrap  (persistent root, DontDestroyOnLoad, composition root)
├── SceneLoader     ISceneLoader        order 20
├── GameManager     IGameStateService   order 30
├── SaveManager     ISaveService        order  0
├── AudioManager    IAudioService       order 10
└── UIManager       IUIService          order 25
```

**Bootstrap** is the only object marked `DontDestroyOnLoad`. It validates the config assets,
applies platform settings, registers `IConfigProvider`, initialises every `IGameService` in
ascending `InitializationOrder` and then hands control to the state machine. Shutdown runs in
reverse order on application quit.

**Dependency direction** is enforced by assembly definitions:

```text
MoveRush.Core  ←  MoveRush.Managers  ←  MoveRush.Editor
```

Core never references Managers. Managers talk to Core through interfaces resolved from
`ServiceLocator`, so any implementation can be replaced or faked without touching a call site.

**Event-driven flow.** Systems never call each other directly:

- Direct C# events (`IGameStateService.StateChanged`, `ISceneLoader.LoadProgressed`) for the
  services a system already holds.
- `EventBus<T>` for fully decoupled listeners. `EventBusRegistry.ClearAll()` flushes every
  channel on quit so no subscriber survives a domain-reload-free play session.

**State machine.** `GameManager` owns a declarative transition table:

| From     | To                |
| -------- | ----------------- |
| Boot     | Splash, Loading   |
| Splash   | Loading, MainMenu |
| MainMenu | Loading           |
| Loading  | Splash, MainMenu  |

Illegal transitions are rejected and logged instead of throwing, so a mis-wired button cannot
crash a shipped build. Gameplay states are appended in Phase 2 — existing enum values keep their
numeric value.

---

## Save system

JSON, written to `Application.persistentDataPath`. `PlayerPrefs` holds exactly one key
(`MoveRush.SavePath`, the resolved file location) and nothing else.

- `SaveManager` (`ISaveService`) owns the in-memory profile and decides *when* to persist:
  on `Modify(..., saveImmediately: true)`, on the auto-save interval, on application pause and
  on shutdown.
- `JsonSaveRepository` (`ISaveRepository`) owns *where and how* bytes are stored. Writes are
  atomic (temp file, then replace) and the previous file is kept as `.bak` and restored
  automatically when the main file is unreadable.
- `SaveFile` wraps the profile with a schema version, a UTC timestamp and the app version, which
  is what makes future migrations possible instead of a wipe.

Profile contents: `Username`, `Level`, `Xp`, `Coins`, `BestScore`, `Settings`
(master/music/sfx volume, muted, vibration, quality level, language).

Editor helpers: `MoveRush > Save Data > Reveal Save Location / Log Save Contents / Delete Save File`.

Usage:

```csharp
ISaveService save = ServiceLocator.Get<ISaveService>();
save.Modify(data => data.AddCoins(50));
save.Modify(data => data.TrySetBestScore(1200), saveImmediately: true);
```

---

## Configuration

Nothing is hard-coded. Three ScriptableObjects in
`Assets/_Project/ScriptableObjects/Config` drive the whole foundation:

| Asset          | Owns                                                                        |
| -------------- | --------------------------------------------------------------------------- |
| `GameConfig`   | Scene names, splash duration, minimum loading time, frame rate, VSync, quality and language defaults, save file name, auto-save interval, verbose logging |
| `AudioConfig`  | Mixer and exposed parameters, default volumes, sfx pool size, music fade duration, the music and sfx clip bank |
| `PlayerConfig` | Default username, starting level and coins, level cap, XP curve             |

They are published as `IConfigProvider` by the bootstrapper, so every system reads the same data.

---

## Conventions

- One class per file, max 300 lines, XML documentation on every public member.
- Namespaces mirror folders: `MoveRush.Core`, `MoveRush.Core.Config`, `MoveRush.Core.Data`,
  `MoveRush.Core.Events`, `MoveRush.Core.Services`, `MoveRush.Core.Utilities`,
  `MoveRush.Managers`, `MoveRush.Managers.Persistence`, `MoveRush.EditorTools`.
- All logging goes through `MoveRush.Core.Utilities.Log`; informational calls are stripped from
  release builds.
- Serialized fields are private with `[SerializeField]` and exposed through properties.

## Reserved for later phases

`Scripts/Gameplay`, `Scripts/Player`, `Scripts/AI` and `Scripts/Network` are empty on purpose.
Each contains a README stating the namespace, the assembly definition it must declare and the
dependency rules it has to respect.
