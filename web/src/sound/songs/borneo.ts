import type { Song } from '../score';
import { MOTIF, silent } from './jom-gerak';

/** Written for this game. It climbs step by step, as the path does. */
const TUNE = [
  '6.66..a-..c.a---',
  'e..c..a---..6.a.',
  'a.aa..c-..d.c---',
  'a..6..4---..6.a.',
  'c.cc..e-..c.a---',
  'c..a..5---..5.a.',
  'b.bb..d-..c.b---',
  'b..7..5---..5.7.'
];

/** The moment when the mist opens. */
const SUMMIT = [
  'c-------a---6---',
  'd-------b---7---',
  'e-------c---a---',
  'c---b---a---6---',
  'f-------e---c---',
  'e-------d---b---',
  'c-------a---5---',
  'b---7---5.6.7.b.'
];

/** Under the trees: many pieces of wood talk to each other above an electronic beat. */
export const borneo: Song = {
  name: 'Jom Gerak! (Borneo)',
  tempo: 130,
  key: 60,
  swing: 0.1,
  chords: [6, 6, 4, 4, 1, 1, 5, 5, 6, 6, 4, 4, 1, 1, 5, 5, 4, 5, 6, 6, 4, 5, 1, 5, 1, 1, 4, 5, 6, 4, 2, 5],
  drums: [
    { sound: 'crash', from: 1, gain: 0.16, side: 0.2, hits: ['9...............', ...silent(7)] },
    { sound: 'rise', from: 1, gain: 0.13, hits: [...silent(7), '9...............'] },
    { sound: 'kick', from: 1, gain: 0.61, hits: ['9...9...9...9...', '9...9...9..69...'] },
    { sound: 'woodLow', from: 1, gain: 0.42, side: -0.35, hits: ['9..7..9...7.9...', '9..7..9..7..9.7.'] },
    { sound: 'wood', from: 1, gain: 0.34, side: 0.4, hits: ['..6.7..6.7..6.7.', '..6.7..6.7.67.66'] },
    { sound: 'clap', from: 1, gain: 0.7, hits: ['....9.......9...'] },
    { sound: 'dum', from: 2, gain: 0.46, side: -0.15, hits: ['9..9..9.....9.9.', '9..9..9...9.9999'] },
    { sound: 'shaker', from: 2, gain: 0.27, side: 0.3, hits: ['7494749474947494'] },
    { sound: 'hat', from: 3, gain: 0.42, side: 0.2, hits: ['..9...9...9...9.'] },
    { sound: 'openHat', from: 3, gain: 0.26, side: -0.2, hits: ['..9...9...9...9.'] },
    { sound: 'snare', from: 3, gain: 0.42, hits: ['....9.......9...', '....9..5....9..5', '....9.......9...', '....9..5.5..9797'] }
  ],
  lines: [
    { sound: 'marimba', from: 1, gain: 0.58, side: -0.1, bars: [...TUNE, ...TUNE, ...silent(8), ...MOTIF] },
    { sound: 'flute', from: 1, gain: 0.33, side: 0.1, bars: [...silent(16), ...SUMMIT, ...silent(8)] },
    { sound: 'pluck', from: 2, gain: 0.32, side: 0.3, bars: [...silent(8), ...TUNE, ...silent(8), ...MOTIF] }
  ],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.27, octave: -2, bars: ['1-.1..1.8-.1..5.', '1-.1..1.8-.5..8.'] },
    { sound: 'marimba', from: 1, gain: 0.24, side: 0.35, octave: -1, bars: ['1.51.51.1.51.58.'] },
    { sound: 'marimba', from: 1, gain: 0.24, side: -0.35, octave: 0, bars: ['..3..3..3..3..5.'] },
    { sound: 'bamboo', from: 2, gain: 0.26, side: 0.45, octave: 0, bars: ['5.......8.......'] },
    { sound: 'keys', from: 3, gain: 0.2, side: -0.4, octave: 1, bars: ['1.3.5.3.8.5.3.5.'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.25, octave: 0 }
};
