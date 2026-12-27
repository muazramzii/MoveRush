# MoveRush in the browser

## How a movement gets to the screen

```mermaid
flowchart LR
    CAM[Webcam] -->|newest picture only| WORKER[Pose model in a worker]
    WORKER -->|ten joints and the time of the picture| MOTION[Recognition]
    MOTION -->|command| RUN[Run, 50 steps a second]
    KEYS[Keyboard] -->|command| RUN
    RUN --> VIEW[3D picture, as fast as the display]
```

- The model gets one picture at a time. While it works, newer pictures replace each other, so a slow computer sees
  less often but never late. Poses older than the limit in `settings.ts` are thrown away.
- The run counts in whole numbers and fixed steps. It gives the same result on every computer and on the server.
- The picture reads the run and never changes it.

| Folder | Holds |
| --- | --- |
| `src/pose` | Camera, worker with the model, measurements |
| `src/motion` | Calibration, movements, somebody in front of the player, the way from the camera to the run |
| `src/sim` | Course, rules, trace of commands. The same as `Simulation` in C# and `simulation` on the server |
| `src/online` | Account, ranked runs and leaderboards |
| `src/game` | Phases of a game, settings in the browser |
| `src/view` | Character, obstacles, effects, cameras, picture quality |
| `src/view/worlds` | The worlds: one plan each, a shared kit of things to build with, and what draws a plan |
| `src/ui` | Screens, texts in Malay and English |
| `e2e` | Browser tests with a drawn person as the camera |

## A world

A world is a plan, for example [`sawah.ts`](src/view/worlds/sawah.ts): colours, light, sky, a list of props and at
least six segments. A segment says how the ground lies beside the track and where the props stand.

- `route.ts` puts the segments in an endless order. It never shows the same one twice at once.
- `ground.ts` makes neighbouring segments meet at the same height, the `seam` of the plan.
- Props of one kind are drawn together, so hundreds of plants cost one draw call.
- A prop can have `lights` that shine at dusk, `traffic` that passes, and `floats` on the water. `mist` lies between the
  hills. `blocks` names the things that fill a lane here, from [`obstacle-blocks.ts`](src/view/obstacle-blocks.ts).
- A new world is prepared while the one before is still on the screen, so nothing stops when somebody browses.
- A plan cannot touch the course. Every world has the same obstacles and coins for the same seed.

`tests/worlds.test.ts` checks every plan: at least twelve kinds of props, free lanes, rails wherever the ground beside
the track is deep. After a new or changed world take its picture for the card with `npm run build`,
`npm run preview -- --port 4173` and `npm run pictures`. What was made and by whom stands in the
[asset register](../Documentation/assets/ASSET_REGISTER.md).

## A way to play

`sim/modes.ts` describes each way to play with a set of rules: how long it lasts, how fast the runner is, how crowded
the course is, and which rows come first. `Course` and `Run` are the same for all of them.

- `ranked` has the numbers of [COIN_SPRINT_RULES.md](../Documentation/COIN_SPRINT_RULES.md). C# and the server count
  with them too, so a change there needs a new ruleset version. 40 stored runs hold them in place.
- `quick` is endless. The course grows ahead of the runner. Every kind of obstacle is first seen beside the route, then
  on it with a way around. While the camera reads too slowly, the runner slows down.
- `training` brings a movement that went wrong back once at the end. `game/cue.ts` decides when to say what.

`tests/modes.test.ts` runs through dozens of courses of every kind without a hit, and checks the time between two rows.

## A stamp

`game/stamps.ts` says what a stamp costs and what it opens. Nothing is stored for it: a world has its stamp when the best
run there has enough coins ([D21](../Documentation/DECISIONS.md)). A new world needs a sign in `ui/stamp.ts`, and new
clothes need an entry in `OUTFITS` and in `STAMPS_FOR`.

## A runner

`characters/cast.ts` describes who can run: clothes, hair, what is on the back, height. `body.ts` and `head.ts` turn a
description into shapes, and `runner.ts` moves every one of them with the same joints. The poses are in `poses.ts`.

- Everybody has the same speed and the same hitbox. `tests/runner.test.ts` checks for every runner and every headwear
  that the figure fits below a gate, clears a hurdle and keeps the feet on the ground.
- A new runner needs an entry in `CAST`, a name in `ui/runner-strings.ts` and colours that differ from the others when
  seen from behind.

## A release

1. Set the version in `package.json` with `npm version --no-git-tag-version 1.2.3`, and turn "Unreleased" in
   [CHANGELOG.md](../CHANGELOG.md) into an entry for it.
2. After the merge, tag that commit of `main` with `v1.2.3` and push the tag.
3. `release` tests and packs the game and makes a **draft** with a zip and its checksum.
4. Try the zip in front of a real camera, then publish the draft on GitHub.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the game on port 5180 and follows changes |
| `npm run build` | Checks the types and writes `dist` |
| `npm test` | Rules, recognition and game without a browser |
| `npm run e2e` | Plays in the installed Chrome. Add names from `e2e/scenarios.mjs` to run only those |
| `npm run e2e -- --cpu` | The same without the graphics card, as in CI. It does not judge the speed |
| `npm run e2e -- --part=1/3` | The first third of them. In CI three computers share the tests |
| `npm run e2e -- longSession` | A quarter of an hour of runs |

Settings, "Show technical measurements", puts the numbers of the running game on the screen. `H` then shows the
hitboxes.
