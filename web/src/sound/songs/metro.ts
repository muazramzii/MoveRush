import type { Song } from '../score';
import { MOTIF, silent } from './jom-gerak';

const VERSE = [6, 4, 1, 5, 6, 4, 2, 5];
const BRIDGE = [4, 1, 5, 6, 4, 1, 2, 5];

/** Starts with the rhythm of the motif and climbs like a lift. */
const TUNE = [
  '6.6a..c-..b.a---',
  'a..6..4---..6.a.',
  'c.ca..5-..a.c---',
  'b..7..5---..7.b.',
  '6.6a..c-..e.c---',
  'd..c..a---..6.a.',
  'b.bd..b-..6.4---',
  '5..7..b-----7.b.'
];

/** Long notes, for the view over the roofs. */
const LIGHTS = [
  'a-----6-a---d---',
  'c-----a-5-------',
  'b-----7-b---d---',
  'c-----a-6-------',
  'a-----6-a---d---',
  'e-----c-a-------',
  'd-----b-6---b---',
  'b---7---5.6.7.b.'
];

/** The city at the blue hour: a bass that never rests, dry drums and bright synthetic plucks. */
export const metro: Song = {
  name: 'Jom Gerak! (Metro)',
  tempo: 134,
  key: 64,
  swing: 0,
  chords: [...VERSE, ...VERSE, ...BRIDGE, 1, 1, 4, 5, 6, 4, 2, 5],
  drums: [
    { sound: 'crash', from: 1, gain: 0.17, side: 0.2, hits: ['9...............', ...silent(7)] },
    { sound: 'rise', from: 1, gain: 0.13, hits: [...silent(7), '9...............'] },
    { sound: 'kick', from: 1, gain: 0.62, hits: ['9...9...9...9...', '9...9...9...9.6.', '9...9...9...9...', '9...9...9..69..6'] },
    { sound: 'clap', from: 1, gain: 0.8, hits: ['....9.......9...', '....9.......9..4'] },
    { sound: 'hat', from: 1, gain: 0.46, side: 0.25, hits: ['..9...9...9...9.'] },
    { sound: 'hat', from: 2, gain: 0.34, side: -0.25, hits: ['95.795.795.795.7'] },
    { sound: 'snare', from: 2, gain: 0.42, hits: ['....9.......9...', '....9.......9..5', '....9.......9...', '....9..5.5..9797'] },
    { sound: 'wood', from: 2, gain: 0.24, side: 0.45, hits: ['...9..9...9.....', '...9..9...9..9..'] },
    { sound: 'openHat', from: 3, gain: 0.3, side: 0.2, hits: ['..9...9...9...9.'] },
    { sound: 'shaker', from: 3, gain: 0.24, side: -0.35, hits: ['7494749474947494'] }
  ],
  lines: [
    { sound: 'pluck', from: 1, gain: 0.62, side: -0.1, bars: [...TUNE, ...TUNE, ...silent(8), ...MOTIF] },
    { sound: 'keys', from: 1, gain: 0.44, side: 0.1, bars: [...silent(16), ...LIGHTS, ...silent(8)] },
    { sound: 'keys', from: 2, gain: 0.3, side: 0.3, bars: [...silent(8), ...TUNE, ...silent(8), ...MOTIF] },
    { sound: 'flute', from: 3, gain: 0.2, side: 0.25, bars: [...silent(16), ...LIGHTS, ...silent(8)] }
  ],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.25, octave: -2, bars: ['1.1.8.1.1.1.8.1.', '1.1.8.1.1.5.8.5.'] },
    { sound: 'pluck', from: 1, gain: 0.26, side: 0.35, octave: 0, bars: ['1..1..1...1..1..'] },
    { sound: 'pluck', from: 1, gain: 0.26, side: 0.35, octave: 0, bars: ['3..3..3...3..3..'] },
    { sound: 'pluck', from: 1, gain: 0.26, side: 0.35, octave: 0, bars: ['5..5..5...5..5..'] },
    { sound: 'pluck', from: 3, gain: 0.24, side: -0.45, octave: 1, bars: ['1358535313585358'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.21, octave: 0 }
};
