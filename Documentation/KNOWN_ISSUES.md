# Known issues

## Blocking

| Issue | Effect | Needed |
| --- | --- | --- |
| No Unity editor on the development machine | No scenes, prefabs, build or screenshot. Unity code was only type-checked against hand-written stubs | Owner installs Unity ([STATUS.md](STATUS.md)) |
| No camera access, and the pose model does not run inside Unity | Only the local [test page](../tools/Playtest/README.md) can be played with the body | The editor, then [D14](DECISIONS.md) |

## Open

| Issue | Effect |
| --- | --- |
| The arcade runner moves with the frame rate | The track of a seed can be repeated, a run on it cannot. Only Coin Sprint is ranked |
| Thresholds for movements were tested with drawn poses and a drawn figure only | They will need tuning with people |
| Drawn poses are recognised reliably up to 8% point error; at 12% every fifth calibration is refused, at 16% every second | A poor camera or bad light may not be playable |
| A computer that manages fewer than about 10 pictures a second misses quick movements | With the drawn figure at 7 pictures a second, practice noticed neither leaning nor jumping nor crouching; at 11 it noticed everything. A laptop on battery power took 35 to 45 ms for a picture instead of 19 ms, and over 100 ms beside other busy programs |
| Somebody very close to the camera, at least 2.5 times as large as the player in the picture, hides the feet before they are noticed | The game can report a jump ([guide](AI_MOTION_GUIDE.md#measured-with-the-real-networks)) |
| Somebody of similar size who stays in front of the player for about 6 seconds is taken for the player | They control the run until they leave |
| Somebody of similar size right beside or behind the player counts as being in the way, up to 1.4 torso lengths from hips to hips | The run waits until they step aside. With lanes by position the player comes one torso length closer |
| Raising the hands instead of jumping needs both arms | Whoever can raise only one needs the keyboard to jump |
| Hands raised quickly above a picture that cuts off the player's head are not seen | No jump. The calibration refuses such a place, but the camera or the player can move later |
| Some steps of a distant player are missed when the camera lies on its side | The runner paused once for about half a second in about ten seconds ([guide](AI_MOTION_GUIDE.md#measured-with-the-real-networks)) |
| Lanes by position leave little choice of the distance when the camera lies on its side | The calibration accepts only players whose shoulders and feet are 35% to 42% of the picture height apart. A camera in its usual position has no such problem |
| A jump or crouch keeps the runner going for 1.5 seconds, once until the next step ([guide](AI_MOTION_GUIDE.md#gestures)) | Whoever stops after a jump runs that much further. Two movements without a step in between stop the runner until the next step |
| A mirrored camera that is not declared as mirrored swaps left and right | The camera screen needs a switch ([guide](AI_MOTION_GUIDE.md#directions)) |
| Feet exactly at the lower edge of the picture change between "good" and "not visible" | The advice alternates every one to two seconds until the player steps back |
| Players sign in again after every restart | Tokens are not stored yet ([D12](DECISIONS.md)) |
| Accounts cannot be recovered | A forgotten password means a new account |
| The server cannot prove that a person moved | Boards are friendly competition ([SECURITY_REPORT.md](SECURITY_REPORT.md)) |

## For the owner to decide

- The repository has no licence. Others may read the code but have no right to use it.
- Online play needs a public server. None exists, and none will be created without approval.
