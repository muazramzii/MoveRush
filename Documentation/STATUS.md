# Status

Live handoff. Update it with every pull request. States: **Verified** (evidence listed),
**Written** (exists, not proven in the engine), **Blocked**, **Not started**.

## Gates

| Gate | State | Evidence or blocker |
| --- | --- | --- |
| A — Working build | Browser game verified, Unity **blocked** | [Browser game](../web/README.md): `web-ci` plays it in Chrome from the camera to the result. No Unity Editor or licence on the development machine |
| B — Motion slice | Verified in the browser with a drawn figure, tried by one person | Camera to picture in 51 ms (p95) at 30 poses and 60 pictures a second, 32 of 32 movements ([numbers](POSE_BENCHMARK.md)). Refused, missing, busy and unplugged cameras are tested, and so is somebody who leaves the picture. The recognition in C# has its own tests in `rules-ci` ([guide](AI_MOTION_GUIDE.md)). Nothing runs in Unity |
| C — Original game experience | Verified in the browser by eye and by tests, tried by one player | Eight worlds, each with at least six segments, its own light, props, obstacles and song, home screen and choice of worlds, three runners to choose from, obstacles, coins, crash and result screens. Checked in 1080p by eye, 60 pictures a second. Endless, timed and training runs, each with rules of its own. A drawn figure passed 12 of 12 obstacles of the training by following the words on the screen. The camera is set up in three steps, and the runner shows each movement. Stamps, new clothes and a podium reward good runs. Every screen was looked at in Malay and English. Tests check that nothing is cut off, from a phone to 4K |
| D — Audio and competition rules | Rules verified, sound built in the browser | [COIN_SPRINT_RULES.md](COIN_SPRINT_RULES.md): 1,000 courses proven reachable and 40 stored runs, both in `rules-ci`. Real time, pauses and trace recording are tested too. The browser game counts the same 40 runs identically (`web-ci`). Original music and sounds for every moment ([SOUND.md](SOUND.md)), measured and tested in Chrome, but nobody has judged them by ear yet |
| E — Backend, online, Docker | Verified on one computer, no public server | 156 server tests against PostgreSQL. In the browser a new account plays ranked runs with keys and with the drawn camera, loses its connection, finds itself on the board and is deleted, all through the Docker stack (`compose-smoke`). The C# client has 110 tests and played a ranked run against the Docker stack, with a lost connection in between, and both sides counted the same coins; `smoke --full`, restart, backup and restore run on Docker. No public server. [API](API_DOCUMENTATION.md), [Docker](DOCKER_DEPLOYMENT.md), [security](SECURITY_REPORT.md) |
| F — Release candidate | Ready to be tried | Version 0.1.0 of the browser game: a tag builds the archive, tests it, starts it and makes a draft. The owner tries it in front of a real camera and publishes it. Unity is not part of it |
| G — Expansion | Not started | After F |

## The first player

The owner played the browser game in front of a real camera on 27 December 2026, on the development machine. In their
words the look, the menus and the frame rate were fine and smooth. They found three things:

| Found | Answer |
| --- | --- |
| Going to the right and to the left was not recognised | Steps back and second steps were lost. Mended in [#56](https://github.com/muazramzii/MoveRush/pull/56) |
| Nobody sees whether the camera notices them | The corner shows the player and every movement ([#56](https://github.com/muazramzii/MoveRush/pull/56)) |
| Every new run needs a walk to the laptop | One hand chooses, both hands press ([#58](https://github.com/muazramzii/MoveRush/pull/58)) |

They played again on the same day, liked the look, and asked for two more things:

| Wanted | Answer |
| --- | --- |
| Lines for left, middle and right in the camera picture, and to be on the left as soon as they stand there | Three named places. The runner is where the player stands ([#60](https://github.com/muazramzii/MoveRush/pull/60)) |
| A duck that counts at once after dodging a train | Seen on the way down, about 0.1 seconds earlier. Small hops and a bent back no longer get in the way ([#60](https://github.com/muazramzii/MoveRush/pull/60)) |

The answers were tested with a drawn figure. The same person still has to try the last ones.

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

Without the editor: people have to try the browser game. This list takes about half an hour with a webcam and, if there
is one, a television ([guide](TV_SETUP.md)).

| Try | Good when |
| --- | --- |
| Set up the camera, 2 to 3 metres away | The game measures you at the first or second attempt |
| Step to the right, back, to the left and back | The runner follows each step, and the place in which you are lights up in the corner |
| Step to the right and duck at once | The runner is down before the gate |
| 20 times each: left, right, jump, duck | At least 19 of 20 count, and nothing counts that you did not do |
| Stay down for 5 seconds | The runner stays down as long as you do |
| Run into something, then hold up both hands | The run ends at once, and the next one starts clean |
| After a run swipe one hand to the right, hold up both, swipe through the worlds and start one | Each swipe counts once, and nothing moves while you only rest or wipe your face |
| Pull out the camera during a run, or leave the picture | The run waits, and goes on after a countdown |
| Play for 15 minutes | Movements still arrive as quickly as at the start |
| Listen to the music of two or three worlds | It lifts the run and does not get on your nerves |
