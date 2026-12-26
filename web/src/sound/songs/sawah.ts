import type { Song } from '../score';
import { ANSWER, MOTIF, silent } from './jom-gerak';

const VERSE = [1, 1, 4, 5, 6, 4, 2, 5];
const BRIDGE = [4, 5, 3, 6, 4, 5, 1, 1];

/** Golden fields in the morning: a straight electronic beat with plucked strings on top. */
export const sawah: Song = {
  name: 'Jom Gerak! (Sawah)',
  tempo: 128,
  key: 62,
  swing: 0.06,
  chords: [...VERSE, ...VERSE, ...BRIDGE, ...VERSE],
  drums: [
    { sound: 'crash', from: 1, gain: 0.17, side: -0.2, hits: ['9...............', ...silent(7)] },
    { sound: 'rise', from: 1, gain: 0.12, hits: [...silent(7), '9...............'] },
    { sound: 'kick', from: 1, gain: 0.61, hits: ['9...9...9...9...', '9...9...9...9...', '9...9...9...9...', '9...9...9..69.6.'] },
    { sound: 'hat', from: 1, gain: 0.5, side: 0.25, hits: ['..9...9...9...9.', '..9...9...9..59.'] },
    { sound: 'clap', from: 1, gain: 0.83, hits: ['....9.......9...'] },
    { sound: 'wood', from: 1, gain: 0.31, side: -0.45, hits: ['9..7..9.........', '......9..7..9...'] },
    { sound: 'dum', from: 2, gain: 0.42, side: -0.2, hits: ['9.....7.9.......', '9.....7.9....79.'] },
    { sound: 'tak', from: 2, gain: 0.4, side: 0.3, hits: ['...7..8....7..8.', '...7..8..7.7.88.'] },
    { sound: 'shaker', from: 3, gain: 0.26, side: -0.3, hits: ['7494749474947494'] },
    { sound: 'openHat', from: 3, gain: 0.3, side: 0.25, hits: ['..9...9...9...9.'] },
    { sound: 'snare', from: 3, gain: 0.49, hits: ['....9.......9...', '....9.......9..5', '....9.......9...', '....9..4.4..9696'] }
  ],
  lines: [
    { sound: 'string', from: 1, gain: 0.85, side: -0.12, bars: [...MOTIF, ...MOTIF, ...silent(8), ...MOTIF] },
    { sound: 'marimba', from: 1, gain: 0.6, side: 0.12, bars: [...silent(16), ...ANSWER, ...silent(8)] },
    { sound: 'marimba', from: 2, gain: 0.39, side: 0.3, bars: [...silent(8), ...MOTIF, ...silent(8), ...MOTIF] },
    { sound: 'flute', from: 2, gain: 0.28, side: 0.2, octave: 0, bars: [...silent(8), ...silent(8), ...ANSWER, ...silent(8)] }
  ],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.27, octave: -2, bars: ['1-.1..8-..1-5.8.', '1-.1..8-..1-5.5.'] },
    { sound: 'keys', from: 1, gain: 0.23, side: 0.35, octave: 0, bars: ['..1..1....1..1..'] },
    { sound: 'keys', from: 1, gain: 0.23, side: 0.35, octave: 0, bars: ['..3..3....3..3..'] },
    { sound: 'keys', from: 1, gain: 0.23, side: 0.35, octave: 0, bars: ['..5..5....5..5..'] },
    { sound: 'keys', from: 3, gain: 0.21, side: -0.4, octave: 1, bars: ['1.3.5.8.5.3.5.3.', '1.3.5.8.8.5.3.5.'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.2, octave: 0 }
};
