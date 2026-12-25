# Motion control

How body movement becomes game input, and what is proven about it.

> **State on 25 December 2026.** The recognition rules exist and are tested with drawn poses. There
> is no camera access and no pose model in the project yet, and no real person has been recorded or
> tested. Nothing here is a statement about real accuracy.

## Path of a movement

```mermaid
flowchart LR
    CAM[Camera] -.not built.-> MODEL[Pose model]
    MODEL -.not built.-> VIEW[CameraView]
    VIEW --> FRAME[PoseFrame]
    FRAME --> CAL[Calibrator]
    FRAME --> INT[MotionInterpreter]
    CAL --> INT
    INT -.not built.-> INPUT[IInputProvider]
```

`MoveRush.Motion` has no engine reference, so the same code runs in Unity and in CI.

## Directions

`PosePoint.X` grows towards the **player's** right and Y grows upwards, in picture heights.
`CameraView` is the only place that knows about mirroring and rotation. A mirrored preview must not
change it. The calibration refuses a picture in which the right shoulder is on the left, because
both lanes would be swapped.

## Calibration

The player stands still for two seconds, with at least 24 good poses. Moving, or a gap of more than
0.3 seconds, starts it again, and `Issue` says what to change. The result holds medians, not the
single poses. All later measures are divided by the player's torso length, so size and distance do
not matter. No height or distance in centimetres is estimated.

## Gestures

| Gesture | Asked for by | Not triggered by |
| --- | --- | --- |
| Lane | Shoulders 0.35 torso lengths to a side, by leaning or stepping | Holding it, returning, swaying |
| Jump | Hips and both feet rising in two poses in a row | Marching, standing up, one wrong pose, slow rise |
| Crouch | Hips and shoulders 0.35 lower for 0.1 s | Bowing, bending before a jump, landing |
| Pace | Legs taking turns | Shaking one leg, bouncing, more than 330 steps a minute |

- One pose reports one gesture at most: jump before crouch before lane.
- Pace starts with the first step at 40% and reaches 100% at 150 steps a minute. More brings nothing.
- The middle follows slow drift, but only while the player stands upright in the middle.
- Without visible legs only lanes and nothing risky is reported.
- After half a second without a body everything stops. Control returns after a quiet neutral stance.

`MotionSettings` holds every threshold. `Gentle` needs 20% less movement and `Firm` 25% more.

## Measured with drawn poses

Time from the start of the drawn movement to the report, 40 runs each. This leaves out the camera,
the pose model and the display, which will add to it.

| Camera rate | Lean | Jump, after the feet leave | Crouch | First pace |
| --- | --- | --- | --- | --- |
| 15 | 152 ms | 156 ms | 282 ms | 122 ms |
| 24 | 143 ms | 118 ms | 267 ms | 108 ms |
| 30 | 137 ms | 104 ms | 267 ms | 96 ms |
| 60 | 126 ms | 78 ms | 244 ms | 89 ms |

With point errors up to 4% of the torso length (standard deviation), 180 of 180 gestures were
recognised while marching, with no extra one, and 60 minutes of marching gave no false gesture. From
6% on the calibration never finished, so the player would be told that they move. Drawn movements
are cleaner than people, so these numbers only show that the rules do what they are meant to do.

## Still to do

1. Camera access with permission, device choice and release of the camera when it is not needed.
2. A pose model behind an interface, after checking its licence, Windows support and packaging.
3. Connection to `IInputProvider`, a practice screen, and pausing on lost tracking.
4. At least 20 repetitions of each gesture by several consenting people, with misses and false
   triggers counted, and the thresholds adjusted to the result.
5. A low-impact alternative to jumping.
6. Choosing the lane by position instead of by lean.

## Privacy

Poses exist in memory only. Nothing is recorded, stored or sent, and the face is not used.
