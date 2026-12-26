# Coin Sprint — ruleset 2

The ranked mode. Everyone runs the same course until the first hit, for at most 120 seconds. The coins
collected are the result.

## Fairness

- **Same course.** The layout depends only on the challenge seed and the ruleset version.
- **Same pace.** Marching starts and stops the runner. Marching harder never makes it faster.
  A jump or crouch may interrupt the steps for a moment ([guide](AI_MOTION_GUIDE.md#gestures)).
- **Fixed clock.** 6,000 ticks at 50 per second. Standing still or losing tracking costs time and never
  adds any.
- **One hit ends it.** Distance, clock and coins stop in the tick of the hit, and no command counts after it.
- **Always a way through.** The guided route changes at most one lane per row, is never blocked, and
  asks for at most two jumps or slides in a row. Coins follow that route.

## Numbers

| Rule | Value |
| --- | --- |
| Speed | 5.0, 5.5, 6.0 and 6.5 m/s of virtual distance; steps at 150, 300 and 450 m |
| Time between rows | 1.5 to 2.0 s at the speed of the earlier row |
| Lane change | 0.16 s, counts as the new lane after half of it. One more can wait for its end |
| Jump | 0.72 s in the air. Another jump in the air is ignored |
| Slide | From `slide` to `slide_end`, however long. In the air it counts from the landing |
| Hit | The first one ends the run. A standing runner hits nothing |
| Obstacle depth | 0.6 m for the gates to jump over or slide under, 3 m for blocks. The whole way of a tick is checked, so no speed passes through |
| Opening | 20 m without obstacles, then four rows without a jump or slide on the route |

## Ranking

1. Coins, highest first.
2. Rows cleared, highest first.
3. Earlier accepted result.
4. Player identifier.

Jumping, raising the hands instead ([guide](AI_MOTION_GUIDE.md#jumping-without-leaving-the-floor)) and the
keyboard have separate boards.

The arcade score (`coins x 10 + whole metres x 2 + rows cleared x 50`) is shown but never ranks.

## Pauses

The clock stops while the game is paused or the player is out of the picture. A run stops counting
for the board, but can be played to the end, when

- all pauses together take more than 60 seconds; time in which the computer hangs is a pause too,
- the player changes between body and keyboard after the start,
- the trace is full.

The game applies these limits, the server does not know about pauses. It only refuses a run
that arrives sooner than it can have been played, or after 30 minutes.

## Replay

A run is stored as `tick:command` pairs: left, right, jump, slide, slide end, pace start and pace stop. A trace
holds at most 2,000 commands and at most four per tick. It contains no totals, landmarks or video.
A command the rules do not allow at that moment is ignored the same way everywhere.

`Assets/_Project/Tests/Simulation/Fixtures/coin_sprint_v2.txt` stores 40 runs with their expected
results. Any other implementation must reproduce all of them.

Changing a number, the generator or the order of steps requires a new ruleset version and new
stored runs. Old results stay with the version they were played on.

## Versions

| Version | Difference |
| --- | --- |
| 1 | A hit cost 0.8 seconds and the run went on. A slide lasted 0.8 seconds. Commands during a lane change, a landing or a stumble were lost |
| 2 | As described here ([D17](DECISIONS.md)). The courses are the same |

Weekly missions count a run, and the day it was played on, once it has cleared five rows.

## Not decided yet

Row spacing and action timing are untested with people. They need playtests with
real camera latency before a public season, and changing them means ruleset 3.
