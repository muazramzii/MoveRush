import type { Song } from '../score';
import { MOTIF, silent } from './jom-gerak';

/** Its own tune. The rhythm of the first bar comes from the motif. */
const TUNE = [
  '3.35..a-..6.5---',
  '6..a..6-4---..4.',
  '5..3..5-a..b..c.',
  'b..a..7-5---..5.',
  'a.ac..b-..a.6---',
  '6..a..6-4..6..4.',
  '4..6..b-6..b..d.',
  'b---7---5.6.7.b.'
];

/** Question and answer of the bamboo. */
const CALLS = [
  '6.6.a.6.....6.a.',
  '5.5.a.5.....3.5.',
  '7.7.b.7.....5.7.',
  'a.a.c.a.....6.a.',
  'd-----c-a-------',
  'c-----a-5-------',
  'b-----a-7---5---',
  '7.a.b.c.b.a.7.5.'
];

/** Wooden houses at noon: mallets and hand drums lead, and the electronic part stays behind them. */
export const kampung: Song = {
  name: 'Jom Gerak! (Kampung)',
  tempo: 130,
  key: 67,
  swing: 0.14,
  chords: [1, 4, 1, 5, 6, 4, 2, 5, 1, 4, 1, 5, 6, 4, 2, 5, 4, 1, 5, 6, 4, 1, 5, 5, 1, 1, 4, 5, 6, 4, 2, 5],
  drums: [
    { sound: 'crash', from: 1, gain: 0.17, side: -0.2, hits: ['9...............', ...silent(7)] },
    { sound: 'rise', from: 1, gain: 0.12, hits: [...silent(7), '9...............'] },
    { sound: 'kick', from: 1, gain: 0.59, hits: ['9.....7.9.......', '9.....7.9.....7.'] },
    { sound: 'dum', from: 1, gain: 0.46, side: -0.25, hits: ['9..6....9..6..6.', '9..6....9.6...6.'] },
    { sound: 'tak', from: 1, gain: 0.43, side: 0.25, hits: ['....9..5....9...', '....9..5....9.67'] },
    { sound: 'woodLow', from: 1, gain: 0.29, side: 0.45, hits: ['..7...7...7...7.'] },
    { sound: 'hat', from: 2, gain: 0.43, side: 0.2, hits: ['9.6.9.6.9.6.9.6.'] },
    { sound: 'tek', from: 2, gain: 0.34, side: -0.4, hits: ['..5..75...5..7..', '..5..75..75.5775'] },
    { sound: 'clap', from: 2, gain: 0.72, hits: ['....9.......9...'] },
    { sound: 'shaker', from: 3, gain: 0.26, side: -0.3, hits: ['7494749474947494'] },
    { sound: 'openHat', from: 3, gain: 0.28, side: 0.2, hits: ['..9...9...9...9.'] },
    { sound: 'snare', from: 3, gain: 0.46, hits: ['....9.......9...', '....9..5....9...', '....9.......9...', '....9..5.5..9797'] }
  ],
  lines: [
    { sound: 'marimba', from: 1, gain: 0.54, side: -0.1, bars: [...TUNE, ...TUNE, ...silent(8), ...MOTIF] },
    { sound: 'bamboo', from: 1, gain: 0.55, side: 0.15, bars: [...silent(16), ...CALLS, ...silent(8)] },
    { sound: 'bamboo', from: 2, gain: 0.32, side: 0.35, bars: [...silent(8), ...TUNE, ...silent(8), ...MOTIF] }
  ],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.27, octave: -2, bars: ['1-..1.5-8-..5.3.', '1-..1.5-8-..5.5.'] },
    { sound: 'string', from: 1, gain: 0.32, side: 0.35, octave: -1, bars: ['..5..5....5..5..'] },
    { sound: 'string', from: 1, gain: 0.32, side: 0.35, octave: -1, bars: ['..3..3....3..3..'] },
    { sound: 'string', from: 1, gain: 0.32, side: 0.35, octave: -1, bars: ['..8..8....8..8..'] },
    { sound: 'keys', from: 3, gain: 0.24, side: -0.4, octave: 0, bars: ['1.5.3.8.5.3.8.5.'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.18, octave: -1 }
};
