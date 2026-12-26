# Decisions

## D1 — Editor pin moves to 6000.0.58f2

6000.0.32f1 ships a runtime affected by CVE-2025-59489 and builds made with it stay vulnerable.
6000.0.58f2 is the first fixed release on the same LTS branch, so package compatibility risk is
lowest. No assets exist yet, so there is nothing to migrate. Any later 6000.0 patch is acceptable.

## D2 — Rules live in an engine-free assembly

`MoveRush.Simulation` sets `noEngineReferences`. Scoring, spacing and the competitive run must behave
identically in the client and on the server and must be testable without a Unity licence. Unity
compiles the same files; `tools/SimulationTests` links them, it does not copy them.

## D3 — Score uses the best combo of the run

A run normally ends on a hit, and a hit resets the live combo. Weighting the live combo meant the
bonus always vanished at the moment it mattered. Reference value: 412 coins, 2840 m, best combo 18
gives 10,700. Distance is floored; the total saturates at the 32-bit limit.

## D4 — Unity metadata is not written by hand

`.meta` files and GUIDs are left to the editor. The first import must commit them in one change.

## D5 — Coin Sprint uses integers and its own generator

Floating point and engine random numbers can differ between runtimes, and a one-tick difference
changes the coins. The ruleset therefore counts in ticks and millimetres and uses SplitMix64 with a
separate stream per row. Details are in [COIN_SPRINT_RULES.md](COIN_SPRINT_RULES.md).

## D6 — A hit in Coin Sprint costs time, not the run (replaced by D17)

Ending a ranked run on the first hit would turn the board into a survival contest and punish one
camera misread with the whole attempt. A fixed stumble keeps the 120 seconds comparable.

## D7 — Local accounts instead of a hosted identity provider

No provider credentials exist for this project, and the stack has to run without a cloud account.
Accounts therefore use a username, Argon2id and rotating tokens, and collect no email address. The
player table stores a provider-prefixed subject, so a hosted provider can replace this later. Only
one of the two may be active at a time.

## D8 — The server recounts, and stores no events

The client sends commands, the server replays them. Storing only a digest keeps repeated
submissions recognisable and avoids holding a movement log of every player. The cost is that an old
result cannot be recounted after a rule change, which is acceptable because results stay with their
ruleset version.

## D9 — Payouts are capped per day, ranking is not

Five runs a day earn coins and experience. Further runs still count for the board. The mission for
three days accepts any three days of the week. Both avoid rewarding exhaustion or punishing rest.

## D10 — Gesture rules are ours and engine-free

The pose model only delivers points. What counts as a jump is decided in `MoveRush.Motion`, which
knows neither Unity nor the model. The model can be replaced without changing how the game feels,
and the rules are tested without a camera. All lengths are relative to the player's torso, because a
single camera cannot measure real distances.

## D11 — The network client uses HttpClient and no engine code

`UnityWebRequest` needs the editor to be tested. With `HttpClient` the client runs against the real
server in CI today. This fits the Windows build. A browser build would need another transport, and
only that one class. JSON is read with Unity's own Newtonsoft package, field by field, because
reflection breaks when unused code is stripped.

## D12 — Tokens are not stored yet

Windows can protect a refresh token for the current user, but that needs platform code which has to
be tested in a real build. Until then a restart means signing in again. Runs that wait for
submission survive it.

## D13 — The calibration is not stored

The plan asks for a transient calibration in one place and for a stored profile in another. It stays
in memory. Measuring takes two seconds, while a camera or a player that moved in the meantime would
make a stored one wrong without anybody noticing. Camera choice and sensitivity are settings and can
be stored.

## D14 — BlazePose through Unity's Inference Engine, to be proven in the editor

Compared on 26 December 2026 from the publishers' own pages. The networks of the first one were run
afterwards, outside Unity.

| | Unity Inference Engine 2.6.1 with BlazePose | MediaPipeUnityPlugin 0.16.3 |
| --- | --- | --- |
| Editor | 6000.0 and later | 2022.3 and later |
| Windows | Unity's own compute, also on the graphics card | Processor only, "experimental" |
| Size | 15 MB detector and 5.5, 13 or 55 MB landmark model | 290 MB package |
| Licence | Models Apache-2.0, package Unity's terms | MIT, with Apache-2.0 parts |
| Work for us | Steps around the two networks: crop, decode, follow | Ready-made pose task |

The first one is the plan because it is smaller, comes from the engine's maker and leaves the processor
to the game. The plugin is the fallback.

The detector and the "full" landmark model recognised a drawn figure well enough for a whole run
([numbers](AI_MOTION_GUIDE.md#measured-with-the-real-networks)). The steps around them are written
without the engine and follow MediaPipe's published configuration. Its refinement of the points with a
heat map was left out, because it changed nothing that a threshold would notice. The choice counts only
after the model ran inside Unity on the reference computer with a measured delay, and with people. Sources:
[models](https://huggingface.co/unity/inference-engine-blaze-pose),
[package](https://docs.unity3d.com/Packages/com.unity.ai.inference@latest),
[plugin](https://github.com/homuler/MediaPipeUnityPlugin).

## D15 — Raised hands replace the jump, not a raised knee

The plan suggests a raised knee or another accessible movement. Both were shown to the real networks as
a drawn figure, near and far. All numbers are in torso lengths.

| Movement | Drawn | Seen by the networks |
| --- | --- | --- |
| Lively marching step | leg 0.50 higher | 0.21 to 0.29 |
| Knee raised to the hips | 0.84 | 0.62 to 0.66 |
| Hands hanging | 1.08 below the shoulders | 0.91 to 0.97 below |
| Hands beside the head | 0.37 above the shoulders | 0.24 to 0.31 above |

A raised knee differs from marching only by its height, so the limit would depend on how somebody marches.
It also needs balance on one leg. Both hands up is far from every other movement in the game. One hand
does not count, because people touch their face.

Results go to the board for assisted play, because nobody has measured yet whether this is easier than
jumping.

## D16 — The floor decides, and the runner is asked again

For lanes by position the plan leaves open what happens when the runner cannot follow. In Coin Sprint a
runner ignores commands during a pause, and only one lane change can wait. One request per border would
leave the runner in the wrong lane until the next step, and the player could not tell why. So the interpreter compares the
lane of the player with the lane of the runner and asks until they agree. That needs the game to report
the real lane.

The lanes do not follow slow drift, unlike the middle for leaning. Whoever stands beside the middle for a
long time wants to be there, and lanes that moved would be a floor that slips away.

Results count on the same board as leaning. Both ways send the same commands to the same rules, and
nobody has measured a difference yet. If people do, this has to change.

## D17 — The first hit ends a run, and ducking lasts as long as the player ducks

The owner played with a camera and saw a hit that did not end the run as a fault. A stumble of 0.8 seconds
is easy to miss on the screen. The owner decided for the first hit, in ranked runs too. The worry behind D6
stays: one misread movement now costs the attempt. So the recognition has to earn it. In the tests a
drawn body plays whole courses, and one gesture that is missed, late or invented fails them.

A slide of fixed length punished people who stayed down longer. The runner now ducks from `slide` to
`slide_end`, and keeps running meanwhile. Someone who squats through a whole run gains nothing by it, because
low gates have to be jumped.

A second lane change waits for the first instead of being lost, because nobody can press a body twice.

Runs may now be very short. The daily limit on rewards therefore counts coins, not runs.

## D18 — The game is played in the browser

The owner plays the page on their computer, and Unity is still not installed there. The page was a test tool that drew
squares. The game in `web/` replaces it, with its own 3D picture. A browser brings the camera, the
permission for it, and the graphics card for the pose model, and nobody has to install anything.

The rules and the recognition were moved to TypeScript. The C# code stays, because the Unity project and
the checks against the server use it. Three programs now count the same runs, so all three have to agree on
the 40 stored runs in their tests. Whoever changes a rule changes it in all three places.

## D19 — MediaPipe Pose Landmarker Lite reads the body

The measurements are in [POSE_BENCHMARK.md](POSE_BENCHMARK.md). MoveNet Lightning is as fast, but in the drawn pictures it
lost the ankles, and the calibration never accepted a player. MoveNet Thunder needs a strong graphics
card and lost most marching steps. The full MediaPipe model was not better than the lite one.

The model runs in a worker on the graphics card. Without a card, or with one that is slower than the
processor, it runs on the processor.

## D20 — The runner runs by itself, and marching is a choice

Until now the runner only moved while the player marched. A missed step then stopped the run, which felt
like a fault of the game. In a runner the ground always comes closer. So the runner now always runs, and
the settings offer "while I march" for those who want the exercise. Both send the same commands to the same
rules.

Unity's `MotionFlow` still expects marching.

## D21 — A stamp follows from the best run and stays on the device

A world gives its stamp for 40 coins in one run. The game does not store stamps. It reads them from the best
run that it keeps for each world, so runs from before count, and no second list can disagree with the
first. They open nothing but colours. Worlds, ways to play and speed are the same for everybody from the
start.

The stamps are not sent to the server. They change nothing that others can see, and playing alone must
work without an account. Whoever changes the storage of the own browser only gets other clothes.
