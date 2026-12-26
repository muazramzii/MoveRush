import type { Headwear, RunnerId } from '../view/characters/cast';

export interface RunnerStrings {
  readonly choose: string;
  readonly skin: string;
  readonly tones: readonly [string, string, string, string];
  readonly head: string;
  readonly headwear: Readonly<Record<Headwear, string>>;
  /** Nobody should pick a runner for a better score. */
  readonly same: string;
  readonly runners: Readonly<Record<RunnerId, { readonly name: string; readonly mood: string }>>;
}

const ms: RunnerStrings = {
  choose: 'Pilih pelari',
  skin: 'Warna kulit',
  tones: ['Cerah', 'Kuning langsat', 'Sawo matang', 'Gelap'],
  head: 'Di kepala',
  headwear: { cap: 'Topi', band: 'Ikat kepala', scarf: 'Tudung sukan' },
  same: 'Semua pelari sama laju.',
  runners: {
    ari: { name: 'Ari', mood: 'Bangun awal, lari dahulu, sarapan kemudian.' },
    nia: { name: 'Nia', mood: 'Kaki ringan dan sentiasa menang ke tangga.' },
    rafi: { name: 'Rafi', mood: 'Beg galas penuh bekal untuk semua kawan.' }
  }
};

const en: RunnerStrings = {
  choose: 'Choose a runner',
  skin: 'Skin tone',
  tones: ['Light', 'Golden', 'Brown', 'Dark'],
  head: 'On the head',
  headwear: { cap: 'Cap', band: 'Headband', scarf: 'Sports scarf' },
  same: 'All runners are equally fast.',
  runners: {
    ari: { name: 'Ari', mood: 'Up early, runs first, has breakfast later.' },
    nia: { name: 'Nia', mood: 'Light feet, and always first to the stairs.' },
    rafi: { name: 'Rafi', mood: 'A backpack full of snacks for every friend.' }
  }
};

export const runnerStrings = { ms, en };
