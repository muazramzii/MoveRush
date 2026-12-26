/** Everybody runs equally fast and has the same hitbox. The choice is only about looks. */
export const RUNNER_IDS = ['ari', 'nia', 'rafi'] as const;
export type RunnerId = (typeof RUNNER_IDS)[number];

export const HEADWEAR = ['cap', 'band', 'scarf'] as const;
export type Headwear = (typeof HEADWEAR)[number];

/** From light to dark. */
export const SKINS = { light: '#eec39a', golden: '#d49b6c', brown: '#b0713f', dark: '#7d4a2b' } as const;
export type SkinId = keyof typeof SKINS;
export const SKIN_IDS = Object.keys(SKINS) as SkinId[];

export interface Look {
  readonly skin: string;
  readonly hair: string;
  readonly hairstyle: 'short' | 'tail' | 'curls';
  readonly headwear: Headwear;
  readonly jacket: string;
  readonly panel: string;
  /** The line across the jacket and everything else that has to catch the eye. */
  readonly trim: string;
  readonly trousers: string;
  readonly legs: 'joggers' | 'leggings' | 'shorts';
  readonly shoes: string;
  readonly sole: string;
  /** What is seen from behind besides the head. */
  readonly back: 'hood' | 'pouch' | 'pack';
  readonly height: number;
  readonly shoulders: number;
}

type Own = Omit<Look, 'skin' | 'headwear'> & { readonly wears: { readonly skin: SkinId; readonly headwear: Headwear } };

export const CAST: Readonly<Record<RunnerId, Own>> = {
  ari: {
    hair: '#2a1c17',
    hairstyle: 'short',
    jacket: '#f4ecd8',
    panel: '#12807a',
    trim: '#c4f35c',
    trousers: '#17414a',
    legs: 'joggers',
    shoes: '#c4f35c',
    sole: '#ffffff',
    back: 'hood',
    height: 1,
    shoulders: 1,
    wears: { skin: 'golden', headwear: 'cap' }
  },
  nia: {
    hair: '#231a22',
    hairstyle: 'tail',
    jacket: '#b02f63',
    panel: '#f7a834',
    trim: '#fbf3df',
    trousers: '#4b1c3c',
    legs: 'leggings',
    shoes: '#f7a834',
    sole: '#fbf3df',
    back: 'pouch',
    height: 0.97,
    shoulders: 0.93,
    wears: { skin: 'light', headwear: 'band' }
  },
  rafi: {
    hair: '#1f1512',
    hairstyle: 'curls',
    jacket: '#2456ab',
    panel: '#4fcbe0',
    trim: '#ff7a5c',
    trousers: '#182c5b',
    legs: 'shorts',
    shoes: '#ff7a5c',
    sole: '#ffffff',
    back: 'pack',
    height: 1.03,
    shoulders: 1.07,
    wears: { skin: 'brown', headwear: 'band' }
  }
};

/** What somebody chose. Without a choice of their own the runners wear what suits them. */
export interface LookChoice {
  readonly runner: RunnerId;
  readonly skin: SkinId | 'own';
  readonly headwear: Headwear | 'own';
}

export const isSame = (one: Look, other: Look) => (Object.keys(one) as (keyof Look)[]).every(part => one[part] === other[part]);

export function lookOf({ runner, skin, headwear }: LookChoice): Look {
  const { wears, ...own } = CAST[runner];
  return { ...own, skin: SKINS[skin === 'own' ? wears.skin : skin], headwear: headwear === 'own' ? wears.headwear : headwear };
}
