# Status

Live handoff. Update it with every pull request. States: **Verified** (evidence listed),
**Written** (exists, not proven in the engine), **Blocked**, **Not started**.

## Gates

| Gate | State | Evidence or blocker |
| --- | --- | --- |
| A — Working build | Browser game verified, Unity **blocked** | [Browser game](../web/README.md): `web-ci` plays it in Chrome from the camera to the result. No Unity Editor or licence on the development machine |
| B — Motion slice | Verified in the browser with a drawn figure, not with a person | Camera to picture in 51 ms (p95) at 30 poses and 60 pictures a second, 32 of 32 movements ([numbers](POSE_BENCHMARK.md)). Refused, missing, busy and unplugged cameras are tested, and so is somebody who leaves the picture. The recognition in C# has its own tests in `rules-ci` ([guide](AI_MOTION_GUIDE.md)). Nothing runs in Unity |
| C — Original game experience | Begun in the browser | Eight worlds, each with at least six segments, its own light, props, obstacles and song, home screen and choice of worlds, three runners to choose from, obstacles, coins, crash and result screens. Checked in 1080p by eye, 60 pictures a second. Endless, timed and training runs, each with rules of its own. A drawn figure passed 12 of 12 obstacles of the training by following the words on the screen. The camera is set up in three steps, and the runner shows each movement. Stamps, new clothes and a podium reward good runs |
| D — Audio and competition rules | Rules verified, sound built in the browser | [COIN_SPRINT_RULES.md](COIN_SPRINT_RULES.md): 1,000 courses proven reachable and 40 stored runs, both in `rules-ci`. Real time, pauses and trace recording are tested too. The browser game counts the same 40 runs identically (`web-ci`). Original music and sounds for every moment ([SOUND.md](SOUND.md)), measured and tested in Chrome, but nobody has judged them by ear yet |
| E — Backend, online, Docker | Verified on one computer, no public server | 156 server tests against PostgreSQL. In the browser a new account plays ranked runs with keys and with the drawn camera, loses its connection, finds itself on the board and is deleted, all through the Docker stack (`compose-smoke`). The C# client has 110 tests and played a ranked run against the Docker stack, with a lost connection in between, and both sides counted the same coins; `smoke --full`, restart, backup and restore run on Docker. No public server. [API](API_DOCUMENTATION.md), [Docker](DOCKER_DEPLOYMENT.md), [security](SECURITY_REPORT.md) |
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

Without the editor: a last check of every screen, new pictures for the README, a guide for a television, and the first
draft release. People have to try the thresholds and the words of the setup.

Not written because there is nothing true to say yet: TV setup and release documents.
