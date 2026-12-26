# Asset register

Everything that a player sees or hears, where it comes from and what may be done with it. A new file that is not
code belongs in this list in the same pull request.

## Made for MoveRush

These belong to the repository. It has no licence yet ([owner's decision](../KNOWN_ISSUES.md#for-the-owner-to-decide)),
so nobody else may reuse them until then.

| What | Path | How it was made |
| --- | --- | --- |
| Ari, Nia and Rafi, their clothes and movements | `web/src/view/characters/`, `web/src/view/runner.ts`, `web/src/view/poses.ts` | Shapes and movements written in code |
| Obstacles and coins | `web/src/view/obstacles.ts`, `web/src/view/obstacle-blocks.ts`, `web/src/view/obstacle-parts.ts`, `web/src/view/course-view.ts`, `web/src/view/shapes.ts` | Shapes written in code |
| Plants, houses, streets, boats, trains and towers | `web/src/view/worlds/kit/` | Shapes written in code. No building, bridge, mountain or vehicle copies a real one |
| Shop signs, painted walls, kites and patterns | `web/src/view/worlds/kit/letters.ts`, `town.ts`, `coast.ts`, `forest.ts` | Drawn in code for this game: plain words, waves, leaves, diamonds. No brand, existing mural or pattern of a community |
| Worlds, their colours and layouts | `web/src/view/worlds/` | Written for this game. The places are invented and only inspired by the states they name |
| Track surface, sky, clouds, water | `web/src/view/worlds/track.ts`, `web/src/view/sky-dome.ts`, `web/src/view/worlds/sky.ts`, `web/src/view/worlds/water.ts` | Drawn by the program when a world opens |
| Pictures of the worlds | `web/public/worlds/` | Photographed in the running game with `npm run pictures` |
| Wordmark | `web/src/ui/home-screen.ts`, `web/src/ui/style.css` | Letters of Bricolage Grotesque, slanted |
| "Jom Gerak!", all music, instruments, drums, places and effects | `web/src/sound/` | Composed for this game as data and played by formulas ([SOUND.md](../SOUND.md)) |
| Pictures in the documents | `Documentation/images/` | Photographed in the running game |

No model, texture, picture, layout, melody or recording was taken from another game, and none was downloaded.

## From others

| What | Author and source | Licence | Changed | Attribution | May be passed on |
| --- | --- | --- | --- | --- | --- |
| Bricolage Grotesque, typeface | The Bricolage Grotesque Project Authors, npm package `@fontsource-variable/bricolage-grotesque` | SIL Open Font License 1.1 | No | Licence text goes with the font | Yes, also commercially, but not sold by itself |
| Inter, typeface | The Inter Project Authors, npm package `@fontsource-variable/inter` | SIL Open Font License 1.1 | No | Licence text goes with the font | Yes, also commercially, but not sold by itself |
| Pose Landmarker Lite, model | Google, fetched by `web/scripts/assets.mjs` from `storage.googleapis.com/mediapipe-models` | Apache License 2.0 | No | Yes | Yes, also commercially |
| MediaPipe Tasks Vision, program for the model | Google, npm package `@mediapipe/tasks-vision` | Apache License 2.0 | No | Yes | Yes, also commercially |
| three.js, 3D library | three.js authors, npm package `three` | MIT | No | Yes | Yes, also commercially |
