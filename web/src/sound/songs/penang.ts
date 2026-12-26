import type { Song } from '../score';
import { MOTIF, silent } from './jom-gerak';

/** Short notes that fall between the beats. */
const TUNE = [
  '5.5.a..5..c..a..',
  '..c.b.a...5.6.a.',
  '6.6.a..6..c..a..',
  '..c.b.a...6.5.6.',
  'a.a.c..a..d..c..',
  '..d.c.a...6.a.c.',
  'd.d.b..6..d..b..',
  'b.7.5.7.b...d...'
];

/** Everybody leans out of the windows and sings along. */
const HOOK = [
  'c---..a-..c.a---',
  'b---..7-..b.7---',
  'a---..6-..a.6---',
  '7-----b---d-----',
  'c---..a-..c.f---',
  'e---..b-..c.b---',
  'a---..c-..b.a---',
  'b.b.b...d.d.b.7.'
];

/** A street that dances: funky struck strings, a bass that jumps and horns that answer. */
export const penang: Song = {
  name: 'Jom Gerak! (Street)',
  tempo: 132,
  key: 63,
  swing: 0.18,
  chords: [1, 1, 6, 6, 4, 4, 2, 5, 1, 1, 6, 6, 4, 4, 2, 5, 4, 3, 2, 5, 4, 3, 6, 5, 1, 1, 4, 5, 6, 4, 2, 5],
  drums: [
    { sound: 'crash', from: 1, gain: 0.17, side: -0.2, hits: ['9...............', ...silent(7)] },
    { sound: 'rise', from: 1, gain: 0.12, hits: [...silent(7), '9...............'] },
    { sound: 'kick', from: 1, gain: 0.63, hits: ['9..6....9.6.....', '9..6....9.6..6..'] },
    { sound: 'snare', from: 1, gain: 0.55, hits: ['....9..3.3..9...', '....9..3.3..9..4'] },
    { sound: 'hat', from: 1, gain: 0.44, side: 0.25, hits: ['9.6.9.6.9.6.9.66'] },
    { sound: 'tek', from: 1, gain: 0.3, side: -0.4, hits: ['..7..7....7..7..', '..7..7..7.7..77.'] },
    { sound: 'clap', from: 2, gain: 0.66, hits: ['....9.......9...'] },
    { sound: 'wood', from: 2, gain: 0.3, side: 0.45, hits: ['7..7...7..7.....', '7..7...7..7...7.'] },
    { sound: 'shaker', from: 3, gain: 0.26, side: -0.3, hits: ['7494749474947494'] },
    { sound: 'openHat', from: 3, gain: 0.3, side: 0.2, hits: ['......9.......9.'] },
    { sound: 'tak', from: 3, gain: 0.34, side: 0.35, hits: ['.....7..7....7.7'] }
  ],
  lines: [
    { sound: 'keys', from: 1, gain: 0.5, side: -0.1, bars: [...TUNE, ...TUNE, ...silent(8), ...MOTIF] },
    { sound: 'brass', from: 1, gain: 0.3, side: 0.1, bars: [...silent(16), ...HOOK, ...silent(8)] },
    { sound: 'marimba', from: 2, gain: 0.36, side: 0.3, bars: [...silent(8), ...TUNE, ...silent(8), ...MOTIF] }
  ],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.29, octave: -2, bars: ['1..1..8..1.5..8.', '1..1..8..5.3..1.'] },
    { sound: 'clav', from: 1, gain: 0.32, side: 0.35, octave: 0, bars: ['..1..1.1..1..1..'] },
    { sound: 'clav', from: 1, gain: 0.32, side: 0.35, octave: 0, bars: ['..3..3.3..3..3..'] },
    { sound: 'clav', from: 1, gain: 0.32, side: -0.35, octave: 0, bars: ['5..5....5..5..5.'] },
    { sound: 'brass', from: 3, gain: 0.12, side: -0.3, octave: 0, bars: [...silent(1), '..........5.5...'] },
    { sound: 'brass', from: 3, gain: 0.12, side: -0.3, octave: 0, bars: [...silent(1), '..........8.8...'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.18, octave: 0 }
};
