import type { Song } from '../score';

/** The motif takes its time. It plays in the menus and after a run. */
const CALM = [
  '5--56---a---c---',
  'c--b----a---6---',
  '5--56---a---b---',
  '7-------5-------',
  'c--ba---6-------',
  'a--b6---4-------',
  '4--6a---c---b---',
  'b-------7---5---'
];

export const home: Song = {
  name: 'Jom Gerak! (Home)',
  tempo: 100,
  key: 62,
  swing: 0.16,
  chords: [1, 4, 6, 5, 1, 4, 2, 5],
  drums: [
    { sound: 'dum', from: 1, gain: 0.3, side: -0.2, hits: ['9.....6...9.....', '9.....6...9...6.'] },
    { sound: 'tak', from: 1, gain: 0.23, side: 0.3, hits: ['....9.......9...', '....9.......9..5'] },
    { sound: 'shaker', from: 1, gain: 0.21, side: 0.35, hits: ['7.4.7.4.7.4.7.4.'] },
    { sound: 'wood', from: 1, gain: 0.16, side: -0.45, hits: ['......9..7......', '...9......7..9..'] }
  ],
  lines: [{ sound: 'marimba', from: 1, gain: 0.44, side: -0.1, bars: CALM }],
  chordal: [
    { sound: 'bass', from: 1, gain: 0.2, octave: -2, bars: ['1-----..1-5-....', '1-----..1-8-..5.'] },
    { sound: 'string', from: 1, gain: 0.38, side: 0.3, octave: 0, bars: ['1..3..5...3..5..'] }
  ],
  bed: { sound: 'pad', from: 0, gain: 0.2, octave: 0 }
};
