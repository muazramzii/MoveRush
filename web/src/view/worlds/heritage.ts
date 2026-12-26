import { fishingBoat, riverBoat } from './kit/boats';
import { ridge } from './kit/far';
import { hall, lamp, rails } from './kit/railway';
import { BROAD, coconut, shrub, tree, type Leaves } from './kit/plants';
import { Sheet } from './kit/sheet';
import { awning, flowerPots, lanterns, SHOP, shophouse, type ShopPlan } from './kit/shophouses';
import { basket, bicycle, birds, crate, girder, hangingPlants, jar, railing } from './kit/things';
import { archway, fountain, tram, windmill } from './kit/town';
import type { GroundPoint, Placer, Prop, WorldPlan } from './plan';

const CHALK = '#f8e9d2';
const TERRACOTTA = '#bd654b';
const CORAL = '#e49281';
const TURQUOISE = '#519b9c';
const LEAVES: Leaves = { stem: '#2f6b45', middle: '#56a05a', tip: '#b9d670' };

const land = (near: string, middle: string, far: string): readonly GroundPoint[] => [
  [3.4, 0.02, CHALK],
  [3.95, 0.04, near],
  [5, 0.04, near],
  [7, 0.04, middle],
  [14, 0.03, middle],
  [30, 0, far],
  [70, 0, far],
  [150, 0, far]
];
const STREET = land('#e3c7a0', '#dcb98f', '#b9a26a');
const GREEN = land('#e3c7a0', '#8fb45e', '#7fa65a');
/** The river runs along the way, behind a wall. */
const RIVER: readonly GroundPoint[] = [[3.4, -0.9, '#b99a78'], [3.95, -1.5, '#a58a6c'], [5, -2, '#7c8a70'], [7, -2, '#7c8a70'], [25, -2, '#7c8a70'], [26.5, 0.1, '#c9b08a'], [70, 0.1, '#a9a768'], [150, 0, '#a9a768']];
const CANAL: readonly GroundPoint[] = [3.4, 3.95, 5, 7, 14, 30, 70, 150].map((out, i): GroundPoint => [out, i === 0 ? -1.2 : -2, '#7c8a70']);

const SHOPS: Readonly<Record<string, ShopPlan>> = {
  shopCoral: { wall: CORAL, trim: CHALK, shutter: '#2f7f86', tiles: '#b45a40', accent: '#7c3f35', crown: 'arch', sign: 'KOPI' },
  shopTurquoise: { wall: '#7fc0bb', trim: CHALK, shutter: '#a94f3b', tiles: '#b45a40', accent: '#2c6268', crown: 'steps', sign: 'ROTI' },
  shopOchre: { wall: '#efc36b', trim: '#fff6e2', shutter: '#3c7f5f', tiles: '#a9553d', accent: '#8a4a33', crown: 'plain' },
  shopChalk: { wall: '#fbeedb', trim: '#c9785f', shutter: '#4f9a9b', tiles: '#b45a40', accent: TERRACOTTA, crown: 'arch', sign: 'BUNGA' },
  shopRose: { wall: '#d98074', trim: CHALK, shutter: '#f2cf72', tiles: '#a9553d', accent: '#5f3c4a', crown: 'steps' }
};
const shops = Object.fromEntries(Object.entries(SHOPS).map(([name, plan]): [string, Prop] => [name, { shape: () => shophouse(plan) }]));
const NAMES = Object.keys(SHOPS);

/** A closed row of old shops. */
function row(put: Placer, side: -1 | 1, out: number, from: number, count: number, first = 0): void {
  for (let i = 0; i < count; i++) put.one(NAMES[(first + i * 2) % NAMES.length]!, side * out, from + (i + 0.5) * SHOP.width, side * -Math.PI * 0.5);
}

function doors(put: Placer, side: -1 | 1, from = 5, to = put.length - 4): void {
  put.row('pots', side * 5.3, 7.4, { from, to, turn: side > 0 ? Math.PI : 0, wobble: 0.15 });
  put.row('lamp', side * 4.35, 18, { from: from + 6, to, turn: side > 0 ? Math.PI : 0 });
}

/** Lamps over the street from roof to roof. */
const festive = (put: Placer, every: number, from: number, to: number) => put.row('lanterns', 0, every, { from, to });

/** Colourful old houses at a river, inspired by Melaka. */
export const heritage: WorldPlan = {
  id: 'heritage',
  weather: {
    skyTop: '#4fa6cf',
    skyLow: '#fdebd2',
    fog: '#f3ddc4',
    fogFrom: 50,
    fogTo: 136,
    sun: '#fff0d2',
    sunStrength: 2.9,
    sunFrom: [-7, 15, 8],
    skyLight: '#dcefff',
    groundLight: '#d6a67c',
    ambient: 1.45,
    glow: { color: '#fff8e6', from: [-0.3, 0.45, -1], strength: 0.6 }
  },
  obstacles: { frame: '#4a3030', body: '#2c6f78', cover: '#fff3dc', warning: '#e8492f', light: '#e0b45c' },
  blocks: ['barrels', 'cart'],
  dust: '#ecd3b0',
  vista: 70,
  portrait: 71,
  track: { base: '#c98a6f', middle: '#d79a7e', line: '#fffaf0', edge: CHALK, pattern: 'pavers' },
  water: { level: -0.95, deep: '#3f8f93', shine: '#d9efe2' },
  clouds: { color: '#fffaf2', count: 11 },
  props: {
    ...shops,
    archway: { shape: () => archway(CHALK, TERRACOTTA), hasShadow: false },
    walk: { shape: () => hall({ roof: '#b45a40', ridge: '#8f4632', post: '#f3d9b4', end: CHALK }), hasShadow: false },
    tram: { shape: () => tram('#c9543c', CHALK, '#2c4a55') },
    rails: { shape: rails },
    windmill: { shape: () => windmill(CHALK, TERRACOTTA) },
    fountain: { shape: () => fountain(CHALK, '#7fc4c6') },
    awningRed: { shape: () => awning(['#d9604a', CHALK]) },
    awningTeal: { shape: () => awning([TURQUOISE, CHALK]) },
    pots: { shape: () => flowerPots('#b9604a', [LEAVES.stem, LEAVES.tip], '#ff7f8e') },
    lanterns: { shape: () => lanterns(['#e8573f', '#f2b134', '#e8573f', '#ffe3b0'], 5.6), hasShadow: false },
    vines: { shape: () => hangingPlants('#4f9a57', '#ff8fa0') },
    lamp: { shape: () => lamp('#3c4f4c') },
    railing: { shape: () => railing(CHALK, '#d99a7f'), isLevel: true },
    girder: { shape: () => girder('#ecd6b4', '#c9a27c'), isLevel: true },
    boat: { shape: () => fishingBoat({ hull: '#2f7f86', band: '#f2cf72', inside: '#c79a6b', cabin: CHALK }), sway: 0.006, floats: 0.3, hasShadow: false },
    boatSmall: { shape: () => riverBoat({ hull: '#b9543f', band: CHALK, inside: '#c79a6b', cabin: '#8a6544' }), sway: 0.008, floats: 0.16, hasShadow: false },
    tree: { shape: () => tree(31, BROAD, 5.4) },
    palm: { shape: () => coconut(4, 7), sway: 0.0032 },
    shrub: { shape: () => shrub(8, LEAVES, '#ffd27a') },
    crate: { shape: () => crate('#c99a65', '#ff9a45') },
    basket: { shape: () => basket('#d0a468', '#e8573f') },
    jar: { shape: () => jar('#2f7f82') },
    bicycle: { shape: () => bicycle('#2f7f86') },
    birds: { shape: () => birds(8, 4), hasShadow: false }
  },
  seam: { left: STREET, right: STREET },
  segments: [
    {
      name: 'heritage lane',
      length: 62,
      left: STREET,
      right: STREET,
      place(put) {
        put.one('archway', 0, 6);
        row(put, -1, 9.4, 6.4, 10);
        row(put, 1, 9.4, 6.4, 10, 3);
        for (const side of [-1, 1] as const) doors(put, side, 11);
        festive(put, 13, 16, 58);
        put.one('bicycle', -5.2, 18.4, 0.2);
        put.one('bicycle', 5.3, 41.5, 2.9);
        put.one('jar', 5.3, 23.6);
      }
    },
    {
      name: 'river view',
      length: 90,
      left: STREET,
      right: RIVER,
      place(put) {
        row(put, -1, 9.6, 8, 14, 1);
        doors(put, -1, 11);
        put.row('railing', 3.62, 3, { from: 1.5, to: 88.5 });
        for (const [i, along] of [18, 27, 36, 45, 54, 63, 72].entries()) put.one(NAMES[i % NAMES.length]!, 31.5, along, -Math.PI / 2);
        for (const along of [13, 31.6, 49.6, 78]) put.one('palm', 27.6, along, along);
        put.one('boat', 12.4, 30, 0.12);
        put.one('boatSmall', 9, 47, -0.08);
        put.one('boat', 17.5, 63, 3);
        put.one('boatSmall', 14, 78, 0.1);
        put.one('windmill', 40, 84, -1.1);
        put.one('birds', 14, 52);
        put.field('tree', 1, 40, 70, 10, { size: 1.2 });
        put.field('tree', -1, 20, 46, 8, { size: 1.2 });
      }
    },
    {
      name: 'covered walk',
      length: 56,
      left: STREET,
      right: STREET,
      place(put) {
        for (const along of [12, 20, 28, 36, 44]) put.one('walk', 0, along);
        row(put, -1, 11.2, 4, 9, 2);
        row(put, 1, 11.2, 4, 9);
        for (const side of [-1, 1] as const) {
          put.row('vines', side * 5.5, 8, { from: 16, to: 42 });
          put.row('pots', side * 6.6, 8, { from: 12, to: 46, turn: side > 0 ? Math.PI : 0 });
        }
      }
    },
    {
      name: 'market corner',
      length: 64,
      left: STREET,
      right: GREEN,
      place(put) {
        row(put, -1, 11.6, 6, 10, 4);
        for (const [i, along] of [12, 17, 22, 33, 38, 49, 54].entries()) put.one(i % 2 === 0 ? 'awningRed' : 'awningTeal', -6.8, along, Math.PI / 2);
        for (const [i, along] of [14, 19, 42, 47].entries()) put.one(i % 2 === 0 ? 'awningTeal' : 'awningRed', 6.9, along, -Math.PI / 2);
        put.one('fountain', 10.4, 30.5);
        for (const [x, along] of [[-5.1, 26.5], [-5.3, 27.6], [5.2, 23], [5.4, 51]] as const) put.one('crate', x, along, x);
        for (const [x, along] of [[-5.2, 43], [-5.7, 43.9], [5.3, 37.4]] as const) put.one('basket', x, along);
        put.one('bicycle', 5.2, 11, 0.3);
        put.row('shrub', 13.6, 4.6, { from: 6, wobble: 0.5 });
        for (const along of [8, 24, 38, 57]) put.one('tree', 14.6 + (along % 3), along);
        put.one('windmill', 27, 47, -1.2);
        put.field('tree', 1, 22, 44, 9);
        festive(put, 14, 15, 56);
      }
    },
    {
      name: 'tram street',
      length: 72,
      left: STREET,
      right: STREET,
      place(put) {
        put.row('rails', -6.6, 6, { from: 3, to: 70 });
        put.one('tram', -6.6, 28);
        put.one('tram', -6.6, 55);
        row(put, -1, 12.6, 3, 13, 1);
        row(put, 1, 9.4, 8, 5, 2);
        row(put, 1, 9.4, 43, 5, 4);
        doors(put, 1, 11);
        put.one('tree', 9.2, 38.6, 0, 1.1);
        put.one('jar', 6.2, 36.2);
        put.one('bicycle', 5.4, 40.4, 0.4);
      }
    },
    {
      name: 'bridge',
      length: 50,
      left: CANAL,
      right: CANAL,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('railing', side * 3.62, 3, { from: 1.5, to: 48.5 });
          put.row('girder', side * 3.6, 6, { from: 3, to: 47 });
          put.one('palm', side * 8, side < 0 ? 3 : 47.4, side);
          put.row('shrub', side * 6.4, 45.4, { from: 2.2 });
          put.one('shopCoral', side * 13, side < 0 ? 47 : 2.6, side * -Math.PI * 0.5);
        }
        put.one('boat', -10, 24, 1.3);
        put.one('boatSmall', 11, 20, 1.7);
        put.one('boatSmall', 8, 31, 1.5);
        put.one('birds', 10, 26);
      }
    }
  ],
  horizon: () => {
    const sheet = new Sheet();
    ridge(sheet, { far: 212, height: 22, rough: 0.6, top: '#b4d0cc', low: '#f3e4cd', seed: 14, kind: 'hills' });
    ridge(sheet, { far: 204, height: 13, rough: 0.55, top: '#a5c49f', low: '#f3ddc4', seed: 6, kind: 'hills' });
    ridge(sheet, { far: 190, height: 7, rough: 0.5, top: '#86ab72', low: '#e6d2a8', seed: 19, kind: 'trees' });
    return sheet.build();
  }
};
