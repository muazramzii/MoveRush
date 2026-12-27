# Motion control

How body movement becomes game input, and what is proven about it.

> **State on 26 December 2026.** The recognition rules, the way from the calibration to the run and the
> reading of the pose model exist. They are tested with drawn poses, and with a drawn figure that the
> real networks looked at outside Unity. There is no camera access, the networks do not run inside
> Unity yet, and no real person has played. Nothing here is a statement about real accuracy.

## Path of a movement

```mermaid
flowchart LR
    CAM[Camera] -.not built.-> NET[BlazePose networks]
    TRACK[PoseTracker] -.where to look next.-> NET
    NET -.not built.-> TRACK
    TRACK --> FRAME[PoseFrame]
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
change it.

The model names left and right by the look of a body. In a mirrored picture it calls the right arm the
left one, so `PoseReader` swaps the names back when `CameraView` says that the picture is mirrored. A
mirrored camera that nobody declared cannot be found by the calibration: both lanes are swapped, and
the player notices it in practice. The camera screen needs a switch for that. "Sides swapped" in the
calibration only means that somebody shows their back.

## Reading the pose model

BlazePose consists of two networks. `PoseTracker` does not run them. It says which one is next and on
which part of the picture, so a slow network can work in the background.

1. The **detector** looks at the whole picture. `PersonFinder` takes the largest sure person, because
   the player stands closest.
2. The **landmark network** looks at the area around the player and returns 39 points. `PoseReader` takes
   the shoulders, hips, knees, ankles and wrists. Two further points say where to look in the next picture.
3. From then on both networks run for every picture. The detector looks beside the player, left and
   right in turn, for people who are about to walk in front.

### Somebody in front of the player

The landmark network follows whoever is in front, so `PlayerGuard` decides whether its points can be
trusted. They cannot when

- the detector sees somebody at least 0.85 times as large as the player within 1.4 torso lengths, twice
  within 0.4 seconds, or
- the points jump aside by 0.2 torso lengths and the body grows by more than 2% plus 0.7 times the time
  between the pictures. The detector does not see people who are too close to fit into the picture.

This was tried down to 10 pictures a second. Below 5 nobody can be seen twice in time.

There are no poses then. The flow takes the player for lost and goes on with a countdown when they are
back in view: 0.6 seconds after the other person was seen leaving, or after 2.5 seconds if nobody saw
that. `PoseTracker.IsCovered` tells the screen to ask for a free view.

The player is whoever is found at the player's place. Nobody is recognised, so somebody of similar size
who stays in front is taken for the player after these 2.5 seconds and the countdown.

### For the code that will feed the networks

- Call `PoseTracker.Reset` before a new calibration. Otherwise the old place still counts.
- Average the pixels when the picture is made smaller, for example with mip maps. Without that, the
  detector gave a distant player 0.015 instead of at least 0.7, and nobody was found.
- Use the separate presence value to notice that the player left. The shoulders of an empty room still
  had a visibility of 1.0.
- Feet below the picture are reported inside it, with a confidence of up to 0.77. Visible ones had 0.87
  and more. The calibration therefore asks for 0.8.

## Calibration

The player stands still for two seconds, with at least 24 good poses. Moving, or a gap of more than
0.3 seconds, starts it again, and `Issue` says what to change. The advice stays until the poses were
good for a moment, so that it can be read. The result holds medians, not the single poses. All later
measures are divided by the player's torso length, so size and distance do not matter. No height or
distance in centimetres is estimated.

## Gestures

| Gesture | Asked for by | Not triggered by |
| --- | --- | --- |
| Lane, C# and "lean or step" | Shoulders 0.35 torso lengths to a side, by leaning or stepping | Holding it, returning, swaying |
| Lane by position, C# | Hips in another third of the floor, 0.6 torso lengths beside the middle | Leaning, swaying on a border |
| Lane by the lines, the usual way in the browser | [Chest beyond a line](#three-places-between-two-lines), 0.5 beside the middle | Swaying up to 0.35 |
| Jump | Hips and both feet rising in two poses in a row | Marching, standing up, one wrong pose, slow rise |
| Jump, if chosen | Both wrists 0.2 above the shoulders in two poses in a row | One hand, swinging arms, holding the hands up, a hop |
| Crouch, C# | Hips and shoulders 0.35 lower for 0.1 s | Bowing, bending before a jump, landing |
| Crouch, browser | [On the way down](#a-duck-right-after-a-change-of-lanes), with bent knees or a bent back | Short dips, landing |
| Pace | Legs taking turns | Leaning, shaking one leg, bouncing, more than 330 steps a minute |

- One pose reports one gesture at most: jump before crouch before lane.
- Legs count as apart from 0.06 torso lengths. If the points shook during the calibration, this rises up
  to 0.12, which happens at point errors above 2.4%. Small steps are then lost.
- Pace starts with the first step at 40% and reaches 100% at 150 steps a minute. More brings nothing.
- Nobody steps during a jump or a crouch. If the last step was at most 1.1 seconds ago, the runner goes on
  for 1.5 seconds after such a movement was recognised. That works once until the next step. So whoever
  stops after a jump runs up to 1.5 seconds further. Jumping alone never starts the runner, because
  nothing counts as a step while the hips shoot up, in the air or on landing.
- The middle follows slow drift, but only while the player stands upright in the middle.
- Without visible legs only lanes and raised hands are reported.
- After half a second without a body everything stops. Control returns when the player stands upright
  and still for 0.4 seconds, up to 0.6 torso lengths beside the old spot, which becomes the middle.

`MotionSettings` holds every threshold. `Gentle` needs 20% less movement and `Firm` 25% more.

### A lean or a step

The first person who tried the browser game stepped to the side instead of leaning. The step was taken for a lean that
is held, so the step back and a second step to the same side were lost. The browser game now looks at the feet:

- Somebody who leans leaves at least one foot where it was. When **both** ankles are more than 0.25 torso lengths from
  their old place, it is a step.
- Once the feet have stayed within 0.1 for 0.13 seconds, that place is the new middle. The step back is then a movement
  of its own, and a lean counts from there. It also counts when somebody turns back before the feet came to rest.
- More than 1.6 times the player's last step, and at least one torso length, is a way across two lanes.
- Whoever steps may end up 2.5 torso lengths beside the first place without being measured again.
- When the ankles cannot be seen, everything works as before.

Measured with drawn poses, 25 players with 14 steps each, one foot after the other, while marching:

| Steps | Recognised | Added |
|---|---|---|
| 0.5 to 1.3 torso lengths, in 0.25 to 0.9 seconds | 350 of 350 in each case | 0 |
| 15 poses a second, or an error of 0.008 | 350 of 350 | 0 |
| Three times that of a good picture, an error of 0.014 | 350 of 350 | 1 |
| Very slow, 1.6 seconds for a step | 350 of 350 | 2 |
| Without any rest between two steps | 349 of 350 | 1 |
| Across two lanes at once, with steps of 0.65 and more | 505 of 505 | 0 |
| Leaning, with both feet shuffling up to 0.3 | 350 of 350 | 0 |

Two small steps of 0.55 at once were taken for one in 44 of 505 cases. Both feet that shuffle 0.4 to a side and back are
two steps, even if a lean was meant. The recognition in C# does not know steps yet
([known issues](KNOWN_ISSUES.md)).

### Three places between two lines

The same person then asked for lines in the picture, and to be on the left as soon as they stand there. This is now the
usual way to steer in the browser. "Lean or step" from above can still be chosen.

- The lines are 0.5 torso lengths to both sides of where the player was measured, and stay there. The chest decides,
  because it moves first in a step as well as in a lean. Whoever leans across a line is back in the middle when upright.
- The runner is asked to change lanes until it is where the player is. A missed movement repairs itself.
- Somebody on the way to a line is counted 0.06 seconds earlier than their speed says, at most 0.15 torso lengths.
- A line that was crossed waits at 0.35 for the way back, so nobody flickers on it. The picture shows it there.

### A duck right after a change of lanes

A vehicle in one lane and a high gate in the next one ask for both movements within a quarter of a second. Three things
made the duck late:

- It counted only after 0.1 seconds in the low position. Now it counts on the way down, when the body will be 0.5 lower
  after 0.08 more seconds at the same speed.
- Quick steps are often small hops. They were taken for jumps, and a jump has to end before a duck. While the body moves
  to the side at more than 1.5 torso lengths per second, and 0.2 seconds longer, a jump has to rise 0.22 instead of 0.16.
- Bending the back did not count at all, because the hips stay up. Shoulders that sink 0.4 now count too, without what a
  lean to the side takes away from their height.

Measured with 40 drawn players at 30 poses a second, from the start of a duck of 0.45 and 0.65 torso lengths, p50:

| Duck | Before | Now |
|---|---|---|
| Alone | 272 and 234 ms | 170 and 140 ms |
| 0.3 s after the start of a step | 274 and 236 ms | 172 and 143 ms |
| 0.3 s after a step with a hop of 0.16 | 456 ms, 22 of 40 taken for a jump | 138 and 121 ms, none taken for a jump |
| Bending the back by 0.55 | 0 of 25 seen | 25 of 25, 170 ms |

Through the camera picture and the real pose model the runner was low 173 to 258 ms after a drawn player began to bend,
in 24 tries, each 0.25 seconds after the start of a step (`quickDuck` in the browser tests). With two more games running
on the same computer it was up to 313 ms.

Shoulders also sink in the picture when somebody moves away from the camera, but then their feet come up. What the feet
come up is taken off, and a duck ends halfway up from its lowest point. So nobody is stuck in a duck at 0.7 of the size
at which they were measured, and nobody ducks by walking there.

The price: whoever bends the knees 0.35 or more before a jump is shown as ducking for a moment. The jump counts as early
as before. A hop of 0.25 during a step is still a jump.

### Jumping without leaving the floor

Some obstacles can only be jumped. For players who cannot jump, or do not want to, `JumpStyle.RaisedHands`
replaces the hop with raising both hands to the head. It works while marching.

- `MotionFlow.Controls.Choose` changes it, for example from a button in practice. The player is not
  measured again, but practice asks for the new way.
- During a run the choice is fixed. The result belongs on the board for assisted play, `motion_assisted`.
  Whoever connects the online client has to choose the division from
  `MotionFlow.Controls.Jump`.
- Only the chosen way counts. Throwing up the arms while hopping is one jump.
- The hands have to be seen below the shoulders before they count, also at the start of a run and after
  they were out of sight for a quarter of a second. So a jump is missed rather than reported late.

Raised hands were preferred to a raised knee after a measurement ([D15](DECISIONS.md)). They need both
arms. Whoever can raise only one still needs the keyboard.

### Buttons without a mouse

After a run, in a pause and between the worlds the browser game listens to the hands. Both hands above the shoulders for
1.2 seconds press the marked button. One hand that swipes marks another one.

- A swipe goes 0.85 torso lengths to a side within 0.7 seconds, seen from the shoulders, so walking about moves nothing.
  Either hand can swipe to either side.
- It counts between 0.35 and 1.6 torso lengths above the hips, about from the belly to the eyes, and only when the way to
  the side is at least 1.8 times the way up or down. The other hand has to be low.
- The way back does not count for 1.1 seconds.

Measured with drawn poses, 25 players with both hands and to both sides: at least 98 of 100 swipes counted once and to
the right side in each case, with 0.2 to 0.6 seconds for a swipe, 0.6 to 1.3 times the usual size, 15 poses a second or
an error of 0.008. Wiping the face, waving, drinking, a hand on the hip, stretching, one hand or both hands raised,
running with bent arms and walking about gave no swipe in 25 tries each.

### Standing in a lane instead of leaning

With `LaneStyle.Position` the runner takes the lane in which the player stands. `MotionFlow.Controls.Choose`
changes it before a run, like the way to jump.

- The middles of the lanes are one torso length apart, about half a metre. The lane at the side begins
  0.6 beside the middle and ends 0.4 beside it, so swaying on a border changes nothing.
- The hips decide. Leaning moves the shoulders and does nothing.
- The lanes stay where the calibration put them, also after a pause. A player who comes back in another
  lane gets the runner there after the countdown.
- **The game has to set `MotionFlow.RunnerLane` before every pose.** Coin Sprint ignores a lane command during
  a pause, so the request is repeated every 0.2 seconds until the runner is there. Without
  the real lane it would never stop, or stop too early.
- All three lanes have to fit into the picture. If they do not, the calibration asks the player to step
  back or to come to the middle. In the narrow picture of a camera on its side that happens once
  shoulders and feet are more than 42% of its height apart. Closer than that the networks missed steps
  of a player at the side, and at last crouches as well.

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

| Camera rate | Lean | Jump, after the feet leave | Raised hands | Crouch | First pace |
| --- | --- | --- | --- | --- | --- |
| 15 | 152 ms | 156 ms | 326 ms | 285 ms | 78 ms |
| 24 | 142 ms | 117 ms | 285 ms | 269 ms | 72 ms |
| 30 | 137 ms | 108 ms | 271 ms | 267 ms | 67 ms |
| 60 | 126 ms | 80 ms | 248 ms | 244 ms | 56 ms |

The hands took 0.35 seconds from hanging down to well above the head. The time for a jump does not
include bending the knees before it, another 0.35 seconds here.

**Interrupted steps.** Players stood on both feet for 0.8 to 1.4 seconds during a jump, raised hands or a
crouch and then marched on. Before, the runner stopped in almost every try, for 0.4 to 0.9 seconds on
average. Now it stopped in 4 of 360 tries, all with 150 steps a minute and a hop, for about 0.1 seconds:
the player bent the knees so long that the pace was over before the hop. A whole Coin Sprint with ten jumps
and ten crouches lost 37 of 512 metres before and loses none now.

Six hops in a row without a step, one foot 0.1 or 0.2 torso lengths higher than the other, did not start
the runner in any of 18 combinations of camera rate and distance. Before, they did in all of them.

**Distance.** Players who walked back until they looked 5% or 10% smaller seemed to stay in the air for
1.2 seconds after every jump, and a second jump one second later was lost. Now the hips end the jump too.
Both jumps and a crouch after them were recognised at 0.9 to 1.1 times the size of the calibration.

With point errors up to 8% of the torso length (standard deviation), 180 of 180 gestures were
recognised while marching, with no extra one, and 60 minutes of marching gave no false gesture. At 12%
the calibration refused 12 of 60 players and recognised everything from the others. At 16% it refused 33,
and false gestures began. Drawn movements are cleaner than people, so these numbers only show that the
rules do what they are meant to do.

## Measured with the real networks

[PoseCheck](../tools/PoseCheck/README.md) draws a figure, shows it to both networks and compares the
result with the drawn joints. At 30 pictures a second:

- All gestures of the twenty-five scenarios were recognised and none was added. Leaning, jumping and raised
  hands were reported on the same picture as with the drawn joints, crouching at most one picture later.
- The networks show less than half of a small step. With the old threshold of 0.12 the pace was 0.29
  instead of 0.74 for a camera on its side. With 0.06, and more while leaning, it is 0.68 to 0.73. A few
  steps of the distant player are still missed there, and the runner paused once for about half a second
  in each of three runs. While somebody walks past behind the player, the pace is 0.76 instead of 0.83.
- Shoulders, hips and knees were off by up to 0.06 torso lengths and ankles by up to 0.19, but steadily:
  noise in the picture moved them by 0.013 at most.
- Players were found when they filled at least 31% of the height from shoulders to feet. The calibration
  asks for 35%.
- On an Intel i5-11400H with four threads and ONNX Runtime, the detector took 7 ms and the landmark
  network 12 ms (median). On battery power both together took 35 to 45 ms. Every picture needs both. Unity uses another runtime, so its time still has to
  be measured.

**Lanes by position.** Four scenarios: near, far, with a mirrored camera and with a camera on its side. The
player marched, stepped to the right, jumped there, came back, leaned, stepped to the left, crouched there
and went straight to the other side. Each step took 0.4 seconds per lane and was reported 0.23 to 0.27
seconds after it began, on the same picture as with the drawn joints or one next to it.

**Raised hands.** Three scenarios and ten further tries with two raises each were all recognised: near and
far, sideways and in front of the body, slow and quick, with a mirrored camera, a camera on its side and
a noisy picture. Swinging arms, hands at the chin and one raised hand gave nothing in three tries. One
thing is hard to see: a player who stands so close that they fill almost the whole height of the picture
and keeps the hands up for a second seems to stop marching. The runner goes on nevertheless, like during
every jump.

**Somebody in front of the player.** Without `PlayerGuard` the points jumped to a second figure in every
try, and the game reported movements that nobody made. With it, 42 further tries gave no false gesture.
The run waited and went on after a countdown. Somebody small, up to 0.8 times the player's size, mostly
did not hide enough to stop it. The limits were not chosen with these tries. They covered figures of 0.6
to 2.4 times the player's size at 0.8 to 3.5 torso lengths a second, both directions, mirrored and
turned cameras, a distant player, and 30, 15 and 10 pictures a second. What still goes wrong:

| Second figure | What happens |
| --- | --- |
| In front, at least 2.5 times as large as the player | It hides the feet before it is noticed. In three of four tries the game reported a jump |
| Up to 1.2 times as large, stays in front | 6 seconds after it came, the run went on with it as the player |
| Behind, at least 0.9 times as large | The run stops although nobody is in the way |

One published sample photo of a person was tried as well. It shows a yoga pose upside down. The joints
were found, but left and right legs were swapped compared with the picture's own overlay.

## Still to do

1. Camera access with permission, device choice and release of the camera when it is not needed.
2. Running the two networks inside Unity and measuring the delay ([D14](DECISIONS.md)).
3. Connection to `IInputProvider`, and screens for the stages and for choosing the controls. Runs with
   `JumpStyle.RaisedHands` have to be started with `Division.MotionAssisted`. No code checks that yet.
4. At least 20 repetitions of each gesture by several consenting people, with misses and false
   triggers counted, and the thresholds adjusted to the result.

## Privacy

Poses exist in memory only. Nothing is recorded, stored or sent, and the face is not used.
