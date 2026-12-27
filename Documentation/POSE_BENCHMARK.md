# Choosing the pose model

Measured on 26 December 2026 on one laptop: Intel i5-11400H, NVIDIA GTX 1650 Max-Q, Intel UHD, 24 GB, Windows 11,
Chrome 159. **The player in all of it is a drawn figure.** Nobody stood in front of a camera, so these
numbers compare the models. They do not promise how well real players are recognised.

## Why

A recording of the earlier test page showed 7 to 10 poses a second and 90 to 138 ms for the model, on the
processor. Movements arrived late or not at all.

## Speed

Every model ran in a worker in the same page and saw the same film, 640 × 360 at 30 pictures a second for 20
seconds. The time runs from the moment the page had a picture to the moment it had the pose.

| Model | Runs on | Time p50 / p95 | Poses a second |
| --- | --- | --- | --- |
| **MediaPipe Pose Landmarker Lite** | GTX 1650, WebGL | 16.5 / 29.0 ms | 30 |
| MediaPipe Pose Landmarker Full | GTX 1650, WebGL | 18.6 / 31.2 ms | 30 |
| MoveNet Lightning | GTX 1650, WebGL | 17.8 / 27.0 ms | 30 |
| MoveNet Lightning | GTX 1650, WebGPU | 14.5 / 21.5 ms | 30 |
| MoveNet Thunder | GTX 1650, WebGL | 19.6 / 24.9 ms | 30 |
| MediaPipe Pose Landmarker Lite | Intel UHD, WebGL | 25.3 / 30.5 ms | 30 |
| MoveNet Lightning | Intel UHD, WebGL | 24.3 / 48.5 ms | 29 |
| MoveNet Thunder | Intel UHD, WebGL | 80.4 / 105.0 ms | 15 |
| MediaPipe Pose Landmarker Lite | Processor | 58.0 / 77.1 ms | 24 |
| Earlier: two BlazePose networks, two looks a picture | Processor, outside the browser | 47.9 / 69.2 ms | — |

The film had 30 pictures a second, so 30 is the most that any model could reach.

The first look takes between 0.3 and 18.6 seconds, because the graphics card has to compile the model. The
game does this while the menu is open.

## Accuracy

The place of each joint in 1,680 drawn pictures is known. The table shows how far the answers scatter, in lengths
of the upper body (p50 / p95).

| Model | Hips | Ankles | Movements found, of 9 |
| --- | --- | --- | --- |
| **MediaPipe Lite** | 0.017 / 0.087 | 0.022 / 0.095 | 9, none added |
| MediaPipe Full | like Lite | like Lite | 9, none added |
| MoveNet Lightning | — | 0.17 / 0.53 | The calibration refused the player. With looser limits 0 to 8 |
| MoveNet Thunder | like Lite | 0.055 to 0.08 / 0.24 | The calibration refused the player. With looser limits 9, but marching was seen only half of the time |

MoveNet gives low confidence to a drawn figure. With people it may do better, and that was not measured. A single
real photograph, moved about, gave the same order but is weak evidence: it shows one unusual yoga pose.

## Decision

MediaPipe Pose Landmarker Lite on the graphics card. It is as fast as the fastest here, keeps the ankles, and
still works on the small Intel card. MoveNet Lightning on WebGPU is 2 ms faster, which nobody sees.

## In the finished game

The last full run of `node e2e/run.mjs measureMovements`, with all worlds, runners and sounds in the game: 1920 × 1080,
the drawn player marching in front of the camera, 32 leans, jumps and squats in mixed order through the real model.

| Target | Result |
| --- | --- |
| 25 to 30 poses a second | 30 |
| 60 pictures a second | 95 of 100 took 17.7 ms or less |
| Below 100 ms from input to screen, p95 | 36 ms (p50 18 ms) from the camera picture to the drawn answer. **The camera itself and the display are not in it.** They usually add several pictures and could not be measured here |
| At least 95% of the movements | 32 of 32, none added |

With the player in the corner of the screen ([#56](https://github.com/muazramzii/MoveRush/pull/56)) the same test gave 32 of 32 again, none
added, 30 poses a second and 95% of the pictures within 17.6 ms. The answer was drawn 37 ms (p95) after the camera picture.

From the start of a movement to its recognition 279 ms passed (p50). Most of it is the body: a lean needs time to become
a lean. Since [#60](https://github.com/muazramzii/MoveRush/pull/60) it is 173 ms, with 32 of 32 again and 19 ms (p95)
from the camera picture to the answer. Part of that comes from the drawn player, who leans further now to cross a line.

Measured in the world Sawah Sprint. Earlier runs of the same day gave 38 to 51 ms (p95): the model and the picture share
one graphics card, and whatever else the computer does counts too.

### The picture alone

Frame times during a run with the keyboard, over 300 pictures, in Chrome on Windows with the power supply connected.

| Graphics chip | Size and quality | p50 | p95 | p99 |
| --- | --- | --- | --- | --- |
| GTX 1650 Max-Q | 1920 × 1080, high | 16.7 ms | 16.8 ms | 16.9 ms |
| GTX 1650 Max-Q | 3840 × 2160, high | 16.6 ms | 18.7 ms | 19.1 ms |
| Intel UHD | 1920 × 1080, low | 16.7 ms | 18 ms | 18.2 ms |
| Intel UHD | 1920 × 1080, medium | 25.3 ms | 40.9 ms | 57 ms |

"Automatic" starts with medium and judges at every countdown, so the Intel chip ends at low. Loading the pose model
stops the picture for up to 1.3 seconds at a time. It happens in the first five seconds after the page opens and not
during a run, unless somebody starts with the keyboard at once.

### A quarter of an hour

`node e2e/run.mjs longSession` played version 0.1.0 with the drawn camera in 1080p: 94 runs in 15 minutes, with a look at
the numbers every 25 seconds.

| | First look | Last look | Worst of 38 |
| --- | --- | --- | --- |
| Poses a second | 29.5 | 30 | 28.5 |
| Camera picture to drawn answer, p95 | 53 ms | 54 ms | 54 ms |
| Pictures, p99 | 229 ms, while the game still loads | 19.3 ms | 24.1 ms after the first look |
| Memory of the page | 24 MB | 34 MB | 38 MB, between 20 and 38 all the time |
| Shapes and textures on the graphics card | 57 and 5 | 57 and 5 | 57 and 5 |

**The try before that one failed.** At one of its looks the game had read fewer than 25 poses a second. Which look and how
many is not known, because the test did not say, and the cause was not found. A program that trained a model on the
same processor was suspected, but the game kept 29.5 to 30 poses a second in a minute beside it. The test shows all its
numbers now, also when it fails.
