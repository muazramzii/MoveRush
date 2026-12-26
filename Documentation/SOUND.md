# Sound

Everything that can be heard in the browser game is made by the game itself, in `web/src/sound/`. There are no audio
files, no samples and no recordings, so there is nothing to license and nothing to download.

## The music

"Jom Gerak!" was written for MoveRush. Every place has an arrangement of its own and quotes the same melody, whose
mark is the rhythm of its first bar.

| Song | Beats a minute | Key | What leads |
| --- | --- | --- | --- |
| Home | 100 | D major | Mallets and plucked strings, soft hand drums |
| Sawah Sprint | 128 | D major | Plucked strings over a straight electronic beat |
| Kampung Express | 130 | G major | Mallets, bamboo and hand drums, with a tune of its own |
| Metro Rush | 134 | E major | Synthetic plucks and a bass that never rests |
| Heritage Dash | 126 | F major | Plucked strings, hand drums and synthetic horns |
| Coastal Rush | 129 | F sharp major | Glassy tones and a long pipe over light hand drums |
| Borneo Adventure | 130 | C major | Mallets and pieces of wood that talk to each other |
| Penang Street Run | 132 | E flat major | Struck funk strings between the beats, horns that answer |
| Sarawak River Trail | 127 | D major | A long lute with wooden bars, light beat |

A song is data: chords, patterns and lines of notes (`score.ts`, `songs/`). The instruments and drums are formulas
(`instruments.ts`, `drums.ts`). Bamboo, mallets, hand drums and the lute give a colour of the region. The lute is a new
sound made from sine waves and not a copy of a sape. No traditional piece, sacred music or recording was used, and the
melodies were composed from scratch.

The sound of a place is made in the same way: wind, insects, calls of birds that do not exist, a soft wave every six
seconds, running water, or the hum of a far city (`ambience.ts`).

## What is heard when

| Moment | Music | Other sounds |
| --- | --- | --- |
| Home and settings | Home | Place |
| Choice of worlds | The chosen world, softer. One fades into the other | Place |
| Camera setup | Only the chords of the world, so that instructions stay clear | Place, a tone for each practised movement |
| 3, 2, 1 | None | Place, a beat for each number, then the start |
| Run, first 150 m | Drums, bass, melody | Place, answers to every movement and coin |
| Run, from 150 m | More drums and a second voice | |
| Run, from 300 m | Everything | |
| Pause, or the camera has lost the player | None. The run goes on later with the bar that would have come next | Place |
| Crash | Fades within a tenth of a second | The hit, everything else makes room |
| Result | After the closing notes the home song, softly | One ending after a hit, another at the finish, and a longer one for a new record |

The music gets fuller where the runner gets faster. It says nothing about the player's own pace or body. New parts only
begin with a new bar.

## Nothing is only heard

| Sound | What can be seen |
| --- | --- |
| Countdown, start | The numbers and "JOM!" |
| Coin | The coin bursts and the counter jumps |
| Left, right, jump, duck, landing | The runner, and dust on the ground |
| Tracking lost and found | "Kami kehilangan jejak" with the reason, then the countdown |
| Movement recognised in practice | The movement is ticked off |
| Hit | The runner falls, and the result names the obstacle |
| Last five seconds | The clock |
| New record | "Rekod baharu anda" |
| Sound off or on | The picture on the button, and a short notice for the M key |

## How it is played

- A worker makes each bar in one piece, about a second before it is needed, and hands it to the page. The page starts
  one sound for each bar. Neither the pictures nor the camera wait for it.
- Four buses, music, place, effects and buttons, lead to one main volume and a limiter (`mixer.ts`). The settings have a
  volume for the first three and for all of them, and buttons follow the effects. M turns everything off and on. All of
  it is kept in the browser.
- Short sounds share eight voices for each bus. When all are busy the oldest gives way. Coins that come together make
  one sound, and coins in a row climb a scale.
- Browsers keep a page silent until somebody touches it. The first touch or key opens the sound card.
- A hidden page stops its sound card.

## A new song

1. Write it in `web/src/sound/songs/`. Quote `MOTIF` once, and use 32 bars.
2. Add it to `songs/index.ts`, and the place to `ambience.ts`.
3. Run `npm test`. The tests look for wrong bar lengths, notes that instruments cannot play, long notes that grate
   against their chord, clicks, songs that are louder than the others, and seams in the sound of a place.
4. Listen to it. A test cannot tell whether music is good.
