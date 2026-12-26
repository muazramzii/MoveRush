import type { Song } from '../score';
import { MOTIF, silent } from './jom-gerak';

/** Written for this game and not taken from any traditional piece. */
const TUNE = [
  '5.56..5-..3.5---',
  'a..6..a-c---a.6.',
  'c.cb..a-..6.a---',
  'b..7..5---..5.7.',
  'a.ab..c-..e.c---',
  'd..c..a---..6.a.',
  'b.bd..f-..d.b---',
  'b..7..b-----5.7.'
];

/** The water, broad and slow. */
const STREAM = [
  'a-----c-a---6---',
  'b-----c-b---7---',
  'a-----b-c---a---',
  'c-----b-a---5---',
  'c-----e-c---a---',
  'e-----c-b---7---',
  'a-----6-c---a---',
  'b-------5.6.7.b.'
];

/** A river at sunrise: a long lute leads, wooden bars answer and the beat stays light. */
export const river: Song = {
  name: 'Jom Gerak! (River)',
  tempo: 127,
  key: 62,
  swing: 0.08,
  chords: [1, 4, 6, 5, 1, 4, 2, 5, 1, 4, 6, 5, 1, 4, 2, 5, 6, 3, 4, 1, 6, 3, 4, 5, 1, 1, 4, 5, 6, 4, 2, 5],
  drums: [
    { sound: 'crash', from: 1, gain: 0.16, side: 0.2, hits: ['9...............', ...silent(7)] },
    { sound: 'rise', from: 1, gain: 0.12, hits: [...silent(7), '9...............'] },
    { sound: 'kick', from: 1, gain: 0.6, hits: ['9...9...9...9...', '9...9...9...9...', '9...9...9...9...', '9...9...9..69...'] },
    { sound: 'dum', from: 1, gain: 0.4, side: -0.3, hits: ['9..7..7.9..7....', '9..7..7.9..7..7.'] },
    { sound: 'tak', from: 1, gain: 0.36, side: 0.3, hits: ['....8.....7.8...', '....8.....7.8.77'] },
    { sound: 'shaker', from: 1, gain: 0.26, side: -0.35, hits: ['7494749474947494'] },
    { sound: 'clap', from: 2, gain: 0.74, hits: ['....9.......9...'] },
    { sound: 'hat', from: 2, gain: 0.44, side: 0.2, hits: ['..9...9...9...9.'] },
    { sound: 'woodLow', from: 2, gain: 0.3, side: 0.45, hits: ['..7..7....7..7..'] },
    { sound: 'openHat', from: 3, gain: 0.28, side: -0.2, hits: ['..9...9...9...9.'] },
    { sound: 'snare', from: 3, gain: 0.42, hits: ['....9.......9...', '....9.......9..5', '....9.......9...', '....9..4.4..9696'] }
  ],
  lines: [
    { sound: 'lute', from: 1, gain: 0.56, side: -0.1, bars: [...TUNE, ...TUNE, ...silent(8), ...MOTIF] },
    { sound: 'flute', from: 1, gain: 0.31, side: 0.12, bars: [...silent(16), ...STREAM, ...silent(8)] },
    { sound: 'marimba', from: 2, gain: 0.38, side: 0.3, bars: [...silent(8), ...TUNE, ...silent(8), ...MOTIF] }
  ],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.27, octave: -2, bars: ['1-..1-5.8-..5.1.', '1-..1-5.8-..5.8.'] },
    { sound: 'lute', from: 1, gain: 0.2, side: 0.3, octave: -1, bars: ['1.8.1.8.1.8.1.8.'] },
    { sound: 'marimba', from: 1, gain: 0.26, side: 0.4, octave: 0, bars: ['..5.8..5.8..5.8.', '..5.8..5.8..3.5.'] },
    { sound: 'keys', from: 3, gain: 0.2, side: -0.4, octave: 1, bars: ['1.5.3.5.8.5.3.5.'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.21, octave: 0 }
};
