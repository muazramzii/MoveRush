# Known issues

## Blocking

| Issue | Effect | Needed |
| --- | --- | --- |
| No Unity editor on the development machine | No scenes, prefabs, build or screenshot. Unity code was only type-checked against hand-written stubs | Owner installs Unity ([STATUS.md](STATUS.md)) |
| The camera and the pose model do not run inside Unity | The game is played [in the browser](../web/README.md) instead ([D18](DECISIONS.md)) | The editor, then [D14](DECISIONS.md) |

## Open

| Issue | Effect |
| --- | --- |
| The arcade runner moves with the frame rate | The track of a seed can be repeated, a run on it cannot. Only Coin Sprint is ranked |
| Thresholds for movements were tested with drawn poses and a drawn figure only | They will need tuning with people |
| Drawn poses are recognised reliably up to 8% point error; at 12% every fifth calibration is refused, at 16% every second | A poor camera or bad light may not be playable |
| A computer that manages fewer than about 10 pictures a second misses quick movements | The game says so on the screen. On the measured laptop it sees 30 a second with a graphics card and 24 to 28 without one. A laptop on battery power is slower |
| In one of two tries of 15 minutes the game once read fewer than 25 poses a second | For a moment movements may have been seen late. The cause is not known ([numbers](POSE_BENCHMARK.md#a-quarter-of-an-hour)) |
| Nobody has played the browser game in front of a camera for these tests | Everything about recognition and delay comes from drawn figures. The delay of the camera and the display is not measured |
| Nobody has connected a television | The [guide](TV_SETUP.md) was written from settings and not from trying. The game was drawn in 1080p and 4K |
| Tried in Chrome only | Edge uses the same engine. Firefox and Safari may read the camera more slowly or not at all |
| Two tabs of one browser that both hold waiting runs can hand in the same run | The server counts it once and gives both tabs the same answer |
| Somebody very close to the camera, at least 2.5 times as large as the player in the picture, hides the feet before they are noticed | The game can report a jump ([guide](AI_MOTION_GUIDE.md#measured-with-the-real-networks)) |
| Somebody of similar size who stays in front of the player for about 6 seconds is taken for the player | They control the run until they leave |
| Somebody of similar size right beside or behind the player counts as being in the way, up to 1.4 torso lengths from hips to hips | The run waits until they step aside. With lanes by position the player comes one torso length closer |
| Raising the hands instead of jumping needs both arms | Whoever can raise only one needs the keyboard to jump |
| Pressing a button from afar needs both arms, like the raised hands above | Whoever can raise only one can mark another button, but needs the keyboard to press it |
| Whoever stretches after a run with both arms above the shoulders for 1.2 seconds presses the marked button | The next run begins, after a countdown of 3 seconds. The ring beside the words fills up before, and lowering one hand stops it |
| Browser: bending the knees deeply before a jump looks like a duck | The runner ducks for a moment and then jumps. The jump is not later than before |
| Browser: a hop of about 12 cm or more during a step to the side is a jump | The runner cannot duck before it lands, 0.7 seconds later. Lower hops do not count |
| Browser: a camera at the height of the head sees no duck after a quick step back, to 0.8 of the size or less | The body moves up in that picture. Stand where you were measured, or measure again. A camera at hip height has no such problem down to 0.7 |
| Browser: the lines stay where the player was measured | Whoever wanders off while marching ends up in another lane. The picture in the corner shows it. "Lean or step" in the settings takes the lines along |
| C#: ducks are seen as late as before, and bending the back does not count | Only the browser game has the [quick duck](AI_MOTION_GUIDE.md#a-duck-right-after-a-change-of-lanes) and the lines |
| Hands raised quickly above a picture that cuts off the player's head are not seen | No jump. The calibration refuses such a place, but the camera or the player can move later |
| Some steps of a distant player are missed when the camera lies on its side | The runner paused once for about half a second in about ten seconds ([guide](AI_MOTION_GUIDE.md#measured-with-the-real-networks)) |
| Lanes by position leave little choice of the distance when the camera lies on its side | The calibration accepts only players whose shoulders and feet are 35% to 42% of the picture height apart. A camera in its usual position has no such problem |
| Only for "while I march": a jump or crouch keeps the runner going for 1.5 seconds, once until the next step ([guide](AI_MOTION_GUIDE.md#gestures)) | Whoever stops after a jump runs that much further. Two movements without a step in between stop the runner until the next step |
| The C# recognition takes a step to the side for a lean that is held | The step back does not change the lane in the Unity version. The browser game knows steps ([guide](AI_MOTION_GUIDE.md#a-lean-or-a-step)) |
| A mirrored camera swaps left and right, and a program cannot tell | The practice offers to swap the sides after two leans to the wrong one, and the settings have a switch |
| Feet exactly at the lower edge of the picture change between "good" and "not visible" | The advice alternates every one to two seconds until the player steps back |
| Players sign in again after every restart | Tokens are not stored yet ([D12](DECISIONS.md)) |
| Accounts cannot be recovered | A forgotten password means a new account |
| The server cannot prove that a person moved | Boards are friendly competition ([SECURITY_REPORT.md](SECURITY_REPORT.md)) |

## For the owner to decide

- The repository has no licence. Others may read the code but have no right to use it.
- Online play needs a public server. None exists, and none will be created without approval.
