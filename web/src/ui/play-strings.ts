import type { Mode } from '../sim/modes';

const ms = {
  /** The name of the choice between the ways to play. */
  title: 'Cara main',
  modes: {
    quick: 'Tanpa had',
    timed60: '60 saat',
    timed120: '120 saat',
    training: 'Latihan',
    ranked: 'Cabaran minggu ini'
  } satisfies Record<Mode, string>,
  /** Below the title of a result: the place and the way to play. */
  where: (world: string, mode: string) => `${world}, ${mode.toLowerCase()}`,
  train: 'Latihan',
  trained: 'Latihan selesai!',
  passed: (count: number, all: number) => `${count} daripada ${all} halangan dilepasi`,
  allPassed: 'Semua gerakan menjadi. Anda sedia untuk larian sebenar.',
  somePassed: 'Teruskan ke larian sebenar, atau ulang sekali lagi.',
  repeat: 'Ulang latihan',
  good: 'Bagus!',
  later: 'Nanti kita cuba lagi',
  /** What to press, for somebody without a camera. */
  keys: { left: 'Kiri', right: 'Kanan', jump: 'Lompat', duck: 'Tahan untuk tunduk' },
  /** While the runner is low and a gate is above. */
  stayLow: 'Kekal rendah'
};

export type PlayStrings = typeof ms;

const en: PlayStrings = {
  title: 'How to play',
  modes: {
    quick: 'Endless',
    timed60: '60 seconds',
    timed120: '120 seconds',
    training: 'Training',
    ranked: 'Challenge of the week'
  },
  where: (world, mode) => `${world}, ${mode.toLowerCase()}`,
  train: 'Training',
  trained: 'Training complete!',
  passed: (count, all) => `${count} of ${all} obstacles passed`,
  allPassed: 'Every movement worked. You are ready for a real run.',
  somePassed: 'Go on to a real run, or practise once more.',
  repeat: 'Train again',
  good: 'Well done!',
  later: 'We will try that again',
  keys: { left: 'Left', right: 'Right', jump: 'Jump', duck: 'Hold to duck' },
  stayLow: 'Stay low'
};

export const playStrings = { ms, en } as const;
