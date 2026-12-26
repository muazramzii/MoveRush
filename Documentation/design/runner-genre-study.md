# What makes an endless runner work, and what MoveRush does with it

Notes on principles that anybody can see by playing runners. No game was taken apart for them: no files, recordings,
screenshots, layouts, melodies or texts of another game were used, and none are in this repository.

A runner on a phone answers to a thumb. MoveRush answers to a whole body, seen by a webcam, three metres away from a
television. That changes most of the answers below.

| # | Principle | With a body, a television and a webcam | Decision in MoveRush | How it is checked |
| --- | --- | --- | --- | --- |
| 1 | **The next obstacle is understood before it matters.** One shape means one answer | A squat takes about half a second longer than a swipe, and the player stands far away | Three shapes in every world: solid means go around, low with arrows up means jump, high with arrows down means duck. Worlds change the material and never the outline. At least 1.5 seconds between rows | Course tests on the gap between rows. A picture of every obstacle in every world at 1080p |
| 2 | **Few controls, much to master** | Large movements tire people. Difficulty must not ask for larger ones | Five movements that never get larger. Only the speed and the order of the rows change | Speed table in the rules. The thresholds of a movement do not depend on the distance |
| 3 | **Coins draw the route** | Coins are the only hint that is read without words | Coins lead along the lane that can be run, and in a bow over a hurdle. A second trail may offer more for a detour | Course test: following the coins never hits anything |
| 4 | **Speed is felt from things nearby** | A television fills more of the view than a phone, and shaking makes people unwell | Posts, plants and houses close to the track, dust at each step, a slightly wider view. No shaking. "Less movement" turns the rest off | Settings test, and pictures with both settings |
| 5 | **A hit is clear and final** | Going on after a hit was the worst fault of the first test page | The first hit freezes the run in the same step. The runner sits down, nobody is hurt | Collision tests at the highest speed, browser test `crash` |
| 6 | **The next run is one action away** | The player is not at the keyboard, and has already been measured | "Main lagi" is the only bright button. Both hands up and held does the same. No new calibration | Browser test `replays`: twenty restarts |
| 7 | **Places are the reason to come back** | A run lasts one to three minutes, so a place has to be recognised at once | Eight Malaysian landscapes. Each has its own horizon, buildings, plants, light and music, and one view that opens up in the middle of the run | One picture of the opening view for each world, side by side |
| 8 | **Sound teaches** | The player may look away or not hear at all | Each movement, coin and warning has its own sound, and always a visible twin | Table of sounds with their visible twin |
| 9 | **The first seconds are easy** | The first row must not come while somebody still steps back into place | Four rows with one step to the side before the first jump or duck. The first 20 metres are empty | Course test |
| 10 | **Progress is kept** | Nobody should have to exercise more to see a place | All worlds are open from the start. Medals and clothes mark what was done and change nothing in the rules | Test that no unlock touches the rules |

## What MoveRush does not take over

- No chase and no authority behind the runner. The runner is on a trip, not on the run.
- No real railway as a place to play, and no hint that one could be.
- No energy, lives, loot boxes, daily pressure or purchases.
- No numbers about calories or health.
