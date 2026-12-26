# Status

Live handoff. Update it with every pull request. States: **Verified** (evidence listed),
**Written** (exists, not proven in the engine), **Blocked**, **Not started**.

## Gates

| Gate | State | Evidence or blocker |
| --- | --- | --- |
| A — Working build | **Blocked** | No Unity Editor or licence on the development machine |
| B — Motion slice | Recognition and the way from calibration to run verified with drawn poses, reading the pose model verified with a drawn figure, rest not started | [AI_MOTION_GUIDE.md](AI_MOTION_GUIDE.md): 507 tests in `rules-ci`, and twenty-five scenarios with the real networks outside Unity. A drawn body played six whole courses of Coin Sprint without a hit, and replays counted the same coins. Raising both hands can replace the jump, and the place of the player can replace leaning. Interrupting the steps for a jump or a crouch no longer stops the runner. Somebody who walks past in front of the player no longer controls the game. A local [test page](../tools/Playtest/README.md) plays it with a webcam. In Unity there is no camera access and the networks have not run. No result with a person yet |
| C — Original game experience | Not started | Needs the editor; Blender is not installed |
| D — Audio and competition rules | Rules verified, rest not started | [COIN_SPRINT_RULES.md](COIN_SPRINT_RULES.md): 1,000 courses proven reachable and 40 stored runs, both in `rules-ci`. Real time, pauses and trace recording are tested too. Not connected to the scene, no audio |
| E — Backend, online, Docker | Server and client verified against each other, not connected to a screen | 154 server tests against PostgreSQL and 110 client tests. The client played a ranked run against the Docker stack, with a lost connection in between, and both sides counted the same coins; `smoke --full`, restart, backup and restore run on Docker. No public server. [API](API_DOCUMENTATION.md), [Docker](DOCKER_DEPLOYMENT.md), [security](SECURITY_REPORT.md) |
| F — Release candidate | Not started | Depends on A to E |
| G — Expansion | Not started | After F |

## Gate A detail

| Requirement | State |
| --- | --- |
| Audit of repository and environment | Verified — [PROJECT_AUDIT.md](PROJECT_AUDIT.md) |
| Compile check of every assembly | Verified against API stubs, not the editor |
| Defects provable without the editor | Fixed; engine-free parts tested in `rules-ci` |
| Editor import, scenes, prefabs, `.meta` files | Blocked |
| PlayMode smoke test, Windows build | Blocked |

## Human action needed

1. Install Unity Hub, sign in, and activate a Personal licence if its terms fit.
2. Install Editor 6000.0.58f2 or a later 6000.0 patch with Windows Build Support.

Licence acceptance and sign-in belong to the owner and cannot be automated.

## Next action

The last merged work is listed in [CHANGELOG.md](../CHANGELOG.md), open problems in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md).

With the editor: import, run both setup tools, fix what the real compiler reports, commit scenes,
prefabs, config assets and `.meta` files, then add the PlayMode smoke test. After that Gate B:
camera access, running the BlazePose networks for `PoseTracker` ([D14](DECISIONS.md)) and screens for the
stages of `MotionFlow`.

Without the editor: play on the [test page](../tools/Playtest/README.md) and tune the thresholds with what
people do. Then the open entries of [KNOWN_ISSUES.md](KNOWN_ISSUES.md) that need no people.

Not written because there is nothing true to say yet: art, audio, interface, camera and TV setup,
performance, installation and release documents.
