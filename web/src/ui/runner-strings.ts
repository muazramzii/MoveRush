import type { Headwear, OutfitId, RunnerId, SkinId } from '../view/characters/cast';

export interface RunnerStrings {
  readonly choose: string;
  readonly skin: string;
  readonly tones: Readonly<Record<SkinId, string>>;
  readonly head: string;
  readonly headwear: Readonly<Record<Headwear, string>>;
  readonly clothes: string;
  readonly outfits: Readonly<Record<OutfitId | 'own', string>>;
  /** What a closed outfit still needs. */
  readonly closed: (stamps: number) => string;
  readonly newOutfit: string;
  /** Nobody should pick a runner for a better score. */
  readonly same: string;
  readonly runners: Readonly<Record<RunnerId, { readonly name: string; readonly mood: string }>>;
}

const ms: RunnerStrings = {
  choose: 'Pilih pelari',
  skin: 'Warna kulit',
  tones: { light: 'Cerah', golden: 'Kuning langsat', brown: 'Sawo matang', dark: 'Gelap' },
  head: 'Di kepala',
  headwear: { cap: 'Topi', band: 'Ikat kepala', scarf: 'Tudung sukan' },
  clothes: 'Pakaian',
  outfits: { own: 'Asal', raya: 'Bunga raya', rimau: 'Harimau', kunang: 'Kunang-kunang' },
  closed: stamps => `${stamps} cop lagi`,
  newOutfit: 'Pakaian baharu',
  same: 'Semua pelari sama laju.',
  runners: {
    ari: { name: 'Ari', mood: 'Bangun awal, lari dahulu, sarapan kemudian.' },
    nia: { name: 'Nia', mood: 'Ringan kaki, sentiasa sampai dahulu.' },
    rafi: { name: 'Rafi', mood: 'Beg galas penuh bekal untuk semua kawan.' }
  }
};

const en: RunnerStrings = {
  choose: 'Choose a runner',
  skin: 'Skin tone',
  tones: { light: 'Light', golden: 'Golden', brown: 'Brown', dark: 'Dark' },
  head: 'On the head',
  headwear: { cap: 'Cap', band: 'Headband', scarf: 'Sports scarf' },
  clothes: 'Clothes',
  outfits: { own: 'Own', raya: 'Hibiscus', rimau: 'Tiger', kunang: 'Firefly' },
  closed: stamps => `${stamps} more ${stamps === 1 ? 'stamp' : 'stamps'}`,
  newOutfit: 'New clothes',
  same: 'All runners are equally fast.',
  runners: {
    ari: { name: 'Ari', mood: 'Up early, runs first, has breakfast later.' },
    nia: { name: 'Nia', mood: 'Light feet, always there first.' },
    rafi: { name: 'Rafi', mood: 'A backpack full of snacks for every friend.' }
  }
};

export const runnerStrings = { ms, en };
