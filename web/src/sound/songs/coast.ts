import type { Song } from '../score';
import { MOTIF, silent } from './jom-gerak';

/** Long steps with much air between them. */
const TUNE = [
  'a---..c-..b.a---',
  'b---..d-..c.b---',
  'c---..e-..c.a---',
  'c-..b.a-5-------',
  'a---..c-..b.a---',
  'b---..d-..b.7---',
  'a-----5-3---5---',
  '..5.5.a.c.5.a.c.'
];

/** The line of the horizon. */
const HORIZON = [
  'c-------a---6---',
  'b-------7---5---',
  'a-------6---a---',
  'c-------5-------',
  'e-------c---a---',
  'd-------b---7---',
  'c---a---6---a---',
  'b-----------7.b.'
];

/** Sea wind and warm sand: glassy tones, light hand drums and a bass that rolls. */
export const coast: Song = {
  name: 'Jom Gerak! (Coastal)',
  tempo: 129,
  key: 66,
  swing: 0.04,
  chords: [4, 5, 6, 1, 4, 5, 1, 1, 4, 5, 6, 1, 4, 5, 1, 1, 6, 5, 4, 1, 6, 5, 4, 5, 1, 1, 4, 5, 6, 4, 2, 5],
  drums: [
    { sound: 'crash', from: 1, gain: 0.16, side: -0.2, hits: ['9...............', ...silent(7)] },
    { sound: 'rise', from: 1, gain: 0.13, hits: [...silent(7), '9...............'] },
    { sound: 'kick', from: 1, gain: 0.61, hits: ['9...9...9...9...', '9...9...9...9.5.'] },
    { sound: 'shaker', from: 1, gain: 0.32, side: -0.3, hits: ['7494749474947494'] },
    { sound: 'clap', from: 1, gain: 0.76, hits: ['....9.......9...'] },
    { sound: 'tak', from: 1, gain: 0.3, side: 0.35, hits: ['...6..6....6..6.', '...6..6..6.6.66.'] },
    { sound: 'hat', from: 2, gain: 0.46, side: 0.25, hits: ['..9...9...9...9.'] },
    { sound: 'dum', from: 2, gain: 0.36, side: -0.25, hits: ['9.....7...7.....', '9.....7...7..7..'] },
    { sound: 'openHat', from: 3, gain: 0.3, side: 0.2, hits: ['..9...9...9...9.'] },
    { sound: 'snare', from: 3, gain: 0.44, hits: ['....9.......9...', '....9.......9..5', '....9.......9...', '....9..4.4..9696'] }
  ],
  lines: [
    { sound: 'glass', from: 1, gain: 0.48, side: -0.1, bars: [...TUNE, ...TUNE, ...silent(8), ...MOTIF] },
    { sound: 'flute', from: 1, gain: 0.32, side: 0.15, bars: [...silent(16), ...HORIZON, ...silent(8)] },
    { sound: 'string', from: 2, gain: 0.5, side: 0.3, bars: [...silent(8), ...TUNE, ...silent(8), ...MOTIF] }
  ],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.27, octave: -2, bars: ['1-.1..1-..8-..5.', '1-.1..1-..8-5.3.'] },
    { sound: 'keys', from: 1, gain: 0.2, side: 0.35, octave: 0, bars: ['..1...1...1...1.'] },
    { sound: 'keys', from: 1, gain: 0.2, side: 0.35, octave: 0, bars: ['..3...3...3...3.'] },
    { sound: 'keys', from: 1, gain: 0.2, side: 0.35, octave: 0, bars: ['..5...5...5...5.'] },
    { sound: 'glass', from: 3, gain: 0.17, side: -0.45, octave: 0, bars: ['1.3.5.8.5.3.5.8.', '1.3.5.8.8.5.3.5.'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.23, octave: 0 }
};
