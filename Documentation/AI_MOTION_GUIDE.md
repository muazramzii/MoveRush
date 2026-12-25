# Motion control

How body movement becomes game input, and what is proven about it.

> **State on 26 December 2026.** The recognition rules and the way from the calibration to the run
> exist and are tested with drawn poses. There is no camera access and no pose model in the project
> yet, and no real person has been recorded or tested. Nothing here is a statement about real
> accuracy.

## Path of a movement

```mermaid
flowchart LR
    CAM[Camera] -.not built.-> MODEL[Pose model]
    MODEL -.not built.-> VIEW[CameraView]
    VIEW --> FRAME[PoseFrame]
    FRAME --> FLOW[MotionFlow]
    FLOW --> CAL[Calibrator]
    FLOW --> INT[MotionInterpreter]
    CAL --> INT
    FLOW --> RUN[CoinSprintSession]
    FLOW -.not built.-> INPUT[IInputProvider]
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
- After half a second without a body everything stops. Control returns when the player stands upright
  and still for 0.4 seconds, up to 0.6 torso lengths beside the old spot, which becomes the middle.

`MotionSettings` holds every threshold. `Gentle` needs 20% less movement and `Firm` 25% more.

## From the camera to the run

`MotionFlow` knows the stage, and screens only have to show it.

| Stage | Goes on when |
| --- | --- |
| No camera | Pictures arrive |
| Searching, positioning, calibrating | The player was measured |
| Practice | Every movement was shown, or the player skips it |
| Ready | The game starts a run |
| Countdown, 3 s | The time is over and the player stands neutral |
| Running | The run ends, the player disappears, or somebody pauses |
| Lost, returning | The player stands neutral again. Then a new countdown starts |
| Paused | The player ends the pause. Then a new countdown starts |

- Gestures leave the flow only while running. Practice, countdown and pauses control nothing, and
  nothing is delivered later.
- Nobody has to stop jogging for the countdown. Whoever does not stand still is judged by the
  average of a second. Drawn players with a bounce of up to 0.2 torso lengths started on time in
  320 of 320 tries. After a loss they were back within 4.4 seconds, countdown included, unless the
  upper body swung by 0.2 to each side. Then they have to stand still for a moment.
- A camera that stops sending pictures counts as a lost player after half a second.
- Whoever comes back to a different place, or replaces the camera, is measured again. The run waits.
- The calibration is not stored. It takes two seconds, and a camera that was moved in the meantime
  would make an old one wrong.

## Measured with drawn poses

Median time from the start of the drawn movement to the report, 40 runs each. This leaves out the camera,
the pose model and the display, which will add to it.

| Camera rate | Lean | Jump, after the feet leave | Crouch | First pace |
| --- | --- | --- | --- | --- |
| 15 | 152 ms | 152 ms | 285 ms | 122 ms |
| 24 | 142 ms | 118 ms | 268 ms | 97 ms |
| 30 | 137 ms | 104 ms | 267 ms | 100 ms |
| 60 | 128 ms | 80 ms | 243 ms | 85 ms |

With point errors up to 8% of the torso length (standard deviation), 180 of 180 gestures were
recognised while marching, with no extra one, and 60 minutes of marching gave no false gesture. At
12% about half was missed and 12 of 60 calibrations did not finish. Drawn movements are cleaner than
people, so these numbers only show that the rules do what they are meant to do.

## Still to do

1. Camera access with permission, device choice and release of the camera when it is not needed.
2. The pose model behind an interface. BlazePose through Unity's Inference Engine is chosen but not
   proven ([D14](DECISIONS.md)).
3. Connection to `IInputProvider`, and screens for the stages.
4. At least 20 repetitions of each gesture by several consenting people, with misses and false
   triggers counted, and the thresholds adjusted to the result.
5. A low-impact alternative to jumping.
6. Choosing the lane by position instead of by lean.

## Privacy

Poses exist in memory only. Nothing is recorded, stored or sent, and the face is not used.
