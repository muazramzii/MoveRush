# Architecture

Two games share one set of rules. The [browser game](../web/README.md) is the one that is played. The Unity project
waits for an editor ([D18](DECISIONS.md)). The server replays the runs of both. The 40 stored runs in the tests keep
all three in step.

## Assemblies

An arrow points to the assembly that is used.

```mermaid
flowchart BT
    subgraph free[No engine reference, tested in CI]
        SIM[Simulation]
        MOTION[Motion]
        NET[Network] --> SIM
    end
    subgraph unity[Needs Unity, type-checked against stubs only]
        MAN[Managers] --> CORE[Core]
        GAME[Gameplay] --> CORE
        PLAYER[Player] --> CORE
        EDITOR[Editor] --> MAN
        EDITOR --> GAME
        EDITOR --> PLAYER
    end
    GAME --> SIM
```

| Assembly | Holds |
| --- | --- |
| `Core` | Interfaces, states, events, config assets, profile data |
| `Managers` | Boot order, scene loading, saving, audio and UI services |
| `Gameplay` | Track, coins, obstacles, score, difficulty, pooling |
| `Player` | Character movement, keyboard input, camera |
| `Simulation` | Score formula, obstacle track of the arcade mode, Coin Sprint course, rules, trace and real-time session |
| `Motion` | Output of the pose model to poses, poses to gestures, calibration, the way from the camera to the run |
| `Network` | Connection, sign-in, waiting list, leaderboards |

`Gameplay` and `Player` do not know each other; they meet through interfaces and events in `Core`.
`Motion` and `Network` have no users in a scene yet.

## A ranked run

```mermaid
sequenceDiagram
    participant P as Player
    participant M as MotionFlow
    participant S as CoinSprintSession
    participant N as Network client
    participant A as API
    N->>A: start a run
    A-->>N: seed and ticket
    P->>M: poses
    M->>S: gestures and marching, only while running
    S->>S: 50 ticks a second, writes the trace
    S->>N: finished trace
    N->>A: trace, repeated until there is an answer
    A->>A: replays the trace on its own copy of the course
    A-->>N: coins and rank
```

Written and tested up to the edges of the engine-free code. The parts in Unity that connect them do not
exist yet.

## Who owns which data

| Data | Owner | Leaves the computer |
| --- | --- | --- |
| Camera pictures, poses, calibration | Memory of the game | Never |
| Profile and settings | `moverush.save.json`, with a backup file | No |
| Finished ranked runs | Waiting list file until the server decided | Trace of commands and the player's own count |
| Tokens | Memory of the game | Only to the API |
| Accounts, results, rewards | PostgreSQL ([diagram](DATABASE_ERD.md)) | — |

## Boot and states

`Bootstrap` is the only object that survives scene changes. It checks the config assets, starts every
`IGameService` in its `InitializationOrder` and shuts them down in reverse.

| From | To |
| --- | --- |
| Boot | Splash, Loading |
| Splash | Loading, MainMenu |
| MainMenu | Loading |
| Loading | Splash, MainMenu, Gameplay |
| Gameplay | Paused, GameOver, Loading |
| Paused | Gameplay, MainMenu, Loading |
| GameOver | Gameplay, MainMenu, Loading |

Other transitions are refused and logged. The keyboard runner, its scene and its prefabs are described
in [PHASE2.md](../PHASE2.md).

## Saving

JSON in `Application.persistentDataPath`, written to a temporary file first and then swapped. The
previous file stays as `.bak` and is used when the main file cannot be read. `SaveFile` carries a schema
version for later migrations. In the editor, `MoveRush > Save Data` shows where the file is, logs its
contents or deletes it.

## Configuration

Values that designers change live in ScriptableObjects under
`Assets/_Project/ScriptableObjects/Config`, and in `MotionSettings` and `NetworkSettings` for the
engine-free code. The numbers of Coin Sprint are constants on purpose: they are part of a ruleset
version ([rules](COIN_SPRINT_RULES.md)).
