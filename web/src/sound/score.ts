import type { DRUMS } from './drums';
import type { INSTRUMENTS } from './instruments';

export type DrumName = keyof typeof DRUMS;
export type InstrumentName = keyof typeof INSTRUMENTS;

/** Sixteenths in a bar. */
export const STEPS = 16;
/** How full the music is: only the bed, then the groove, then more of it as the run gets faster. */
export type Fullness = 0 | 1 | 2 | 3;

export interface Note {
  /** Sixteenths from the start of the bar. */
  readonly step: number;
  readonly sound: DrumName | InstrumentName;
  /** Midi number. Drums have none. */
  readonly pitch: number | null;
  readonly gain: number;
  /** Length in sixteenths. Without it a sound rings as long as it wants. */
  readonly length: number | null;
  /** From -1 on the left to 1 on the right. */
  readonly side: number;
}

interface Part {
  readonly from: Fullness;
  /** Some parts give way when the music gets fuller. */
  readonly until?: Fullness;
  readonly gain: number;
  readonly side?: number;
}

/** One bar or several: a digit is a hit and how strong it is, a point is none. */
export interface DrumPart extends Part {
  readonly sound: DrumName;
  readonly hits: readonly string[];
}

/**
 * A line of notes, one string for each bar. `1` to `7` are the steps of the scale, `a` to `g` the same an octave
 * higher and `A` to `G` an octave lower. A dash holds the note and a point is a rest.
 */
export interface LinePart extends Part {
  readonly sound: InstrumentName;
  readonly bars: readonly string[];
  readonly octave?: number;
}

/** Notes of the chord: `1` its root, `3` its third, `5` its fifth, `8` the root above. */
export interface ChordPart extends Part {
  readonly sound: InstrumentName;
  readonly bars: readonly string[];
  readonly octave?: number;
}

export interface Song {
  readonly name: string;
  /** Beats in a minute. */
  readonly tempo: number;
  /** Midi number of the first step of the scale. */
  readonly key: number;
  /** Delay of every second sixteenth, as a share of one. */
  readonly swing: number;
  /** Step of the scale on which the chord of each bar stands. The song is as long as this list. */
  readonly chords: readonly number[];
  readonly drums: readonly DrumPart[];
  readonly lines: readonly LinePart[];
  readonly chordal: readonly ChordPart[];
  /** Chords that lie below everything, also while nobody runs. */
  readonly bed: Part & { readonly sound: InstrumentName; readonly octave: number };
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const LOW = 'ABCDEFG';
const MIDDLE = '1234567';
const HIGH = 'abcdefg';

/** Midi number of a step of the scale. One is the first step, eight the same an octave higher. */
export function pitchOf(key: number, step: number): number {
  const index = step - 1;
  const octave = Math.floor(index / 7);
  return key + octave * 12 + MAJOR[index - octave * 7]!;
}

export const secondsOfBar = ({ tempo }: Pick<Song, 'tempo'>) => 240 / tempo;

const plays = ({ from, until = 3 }: Pick<Part, 'from' | 'until'>, fullness: Fullness) => fullness >= from && fullness <= until;

/** All notes of one bar. The same bar and fullness always give the same notes. */
export function notesOf(song: Song, bar: number, fullness: Fullness): Note[] {
  const index = bar % song.chords.length;
  const chord = song.chords[index]!;
  const notes: Note[] = [];
  const late = (step: number) => step + (step % 2 === 1 ? song.swing : 0);
  for (const { sound, hits, gain, side = 0, ...part } of song.drums) {
    if (!plays(part, fullness)) continue;
    const pattern = hits[bar % hits.length]!;
    for (let step = 0; step < STEPS; step++) {
      const strength = Number(pattern[step]);
      if (strength > 0) notes.push({ step: late(step), sound, pitch: null, gain: (gain * strength) / 9, length: null, side });
    }
  }
  const line = (bars: readonly string[], place: (sign: string) => number | null, write: (step: number, pitch: number, length: number) => void) => {
    const text = bars[bar % bars.length]!;
    for (let step = 0; step < STEPS; step++) {
      const pitch = place(text[step]!);
      if (pitch === null) continue;
      let length = 1;
      while (text[step + length] === '-') length++;
      write(late(step), pitch, length);
    }
  };
  for (const { sound, bars, gain, side = 0, octave = 0, ...part } of song.lines) {
    if (!plays(part, fullness)) continue;
    line(bars, sign => stepOf(sign), (step, place, length) => notes.push({ step, sound, pitch: pitchOf(song.key, place) + octave * 12, gain, length, side }));
  }
  for (const { sound, bars, gain, side = 0, octave = 0, ...part } of song.chordal) {
    if (!plays(part, fullness)) continue;
    line(bars, sign => (MIDDLE + '8').includes(sign) ? Number(sign) : null, (step, place, length) =>
      notes.push({ step, sound, pitch: pitchOf(song.key, chord + place - 1) + octave * 12, gain, length, side })
    );
  }
  const { bed } = song;
  if (plays(bed, fullness)) {
    for (const [i, place] of [1, 3, 5].entries()) {
      notes.push({ step: 0, sound: bed.sound, pitch: pitchOf(song.key, chord + place - 1) + bed.octave * 12, gain: bed.gain, length: STEPS, side: (i - 1) * 0.35 });
    }
  }
  return notes;
}

function stepOf(sign: string): number | null {
  for (const [scale, from] of [[LOW, -6], [MIDDLE, 1], [HIGH, 8]] as const) if (scale.includes(sign)) return scale.indexOf(sign) + from;
  return null;
}
