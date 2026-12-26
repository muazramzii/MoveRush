import type { Song } from '../score';
import { MOTIF, silent } from './jom-gerak';

/** A cheerful tune that jumps down and up again. */
const TUNE = [
  'e.ec..a-..c.e---',
  'd..c..b---..7.b.',
  'c.ca..6-..a.c---',
  'b..a..6---..5.6.',
  'e.ec..a-..c.e---',
  'd..c..b---..b.c.',
  'd.dc..a-..6.a---',
  'b---7---5.6.7.b.'
];

/** Short calls of the horns. */
const FANFARE = [
  '6.66..a...6.....',
  'a.aa..c...a.....',
  '5.55..a...c.b.a.',
  '7-----b---7-----',
  '6.66..a...6.....',
  'a.aa..c...d.....',
  'd---c---b---a---',
  'b---------7.6.7.'
];

/** Old streets on a holiday: hand drums, plucked strings and bright synthetic horns. */
export const heritage: Song = {
  name: 'Jom Gerak! (Heritage)',
  tempo: 126,
  key: 65,
  swing: 0.12,
  chords: [1, 5, 6, 4, 1, 5, 4, 5, 1, 5, 6, 4, 1, 5, 4, 5, 6, 4, 1, 5, 6, 4, 2, 5, 1, 1, 4, 5, 6, 4, 2, 5],
  drums: [
    { sound: 'crash', from: 1, gain: 0.17, side: 0.2, hits: ['9...............', ...silent(7)] },
    { sound: 'rise', from: 1, gain: 0.12, hits: [...silent(7), '9...............'] },
    { sound: 'kick', from: 1, gain: 0.6, hits: ['9...9...9...9...', '9...9...9...9..6'] },
    { sound: 'tak', from: 1, gain: 0.42, side: 0.3, hits: ['..7.9..7..7.9.7.', '..7.9..7..7.9777'] },
    { sound: 'dum', from: 1, gain: 0.4, side: -0.25, hits: ['9.....8.9.......', '9.....8.9..8....'] },
    { sound: 'clap', from: 1, gain: 0.72, hits: ['....9.......9...'] },
    { sound: 'tek', from: 2, gain: 0.32, side: -0.4, hits: ['5.755.755.755.75'] },
    { sound: 'hat', from: 2, gain: 0.44, side: 0.2, hits: ['..9...9...9...9.'] },
    { sound: 'snare', from: 3, gain: 0.45, hits: ['....9.......9...', '....9.......9..5', '....9.......9...', '....9..5.5..9797'] },
    { sound: 'shaker', from: 3, gain: 0.26, side: -0.3, hits: ['7494749474947494'] },
    { sound: 'openHat', from: 3, gain: 0.28, side: 0.2, hits: ['..9...9...9...9.'] }
  ],
  lines: [
    { sound: 'string', from: 1, gain: 0.84, side: -0.1, bars: [...TUNE, ...TUNE, ...silent(8), ...MOTIF] },
    { sound: 'brass', from: 1, gain: 0.46, side: 0.12, bars: [...silent(16), ...FANFARE, ...silent(8)] },
    { sound: 'marimba', from: 2, gain: 0.36, side: 0.3, bars: [...silent(8), ...TUNE, ...silent(8), ...MOTIF] }
  ],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.27, octave: -2, bars: ['1-..5.1-8-..5.1.', '1-..5.1-8-..5.3.'] },
    { sound: 'string', from: 1, gain: 0.3, side: 0.35, octave: -1, bars: ['..5.5...5.5...5.'] },
    { sound: 'string', from: 1, gain: 0.3, side: 0.35, octave: -1, bars: ['..8.8...8.8...8.'] },
    { sound: 'brass', from: 2, gain: 0.13, side: -0.35, octave: 0, bars: [...silent(3), '1.....1...1.....'] },
    { sound: 'brass', from: 2, gain: 0.13, side: -0.35, octave: 0, bars: [...silent(3), '3.....3...3.....'] },
    { sound: 'keys', from: 3, gain: 0.2, side: -0.4, octave: 1, bars: ['1.5.3.5.8.5.3.5.'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.19, octave: -1 }
};
