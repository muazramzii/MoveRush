import { boulders } from './kit/coast';
import { massif, ridge } from './kit/far';
import { fern, fruitTree, giant, greatFlower, lookout, ropes, timberGate } from './kit/forest';
import { shelter, stiltHouse } from './kit/houses';
import { bamboo, banana, shrub, tree, tuft, type Leaves } from './kit/plants';
import { Sheet } from './kit/sheet';
import { basket, birds, crate, fence, girder, railing, wayMark } from './kit/things';
import type { GroundPoint, Placer, WorldPlan } from './plan';

const DEEP: Leaves = { stem: '#1d5347', middle: '#2f7a58', tip: '#8fbf62' };
const LIGHT: Leaves = { stem: '#2f7450', middle: '#5b9f55', tip: '#c2d977' };
const TIMBER = '#7f5f42';
const MOSS = '#6d9f58';

const land = (near: string, middle: string, far: string, rise = 0): readonly GroundPoint[] => [
  [3.4, 0.02, '#a88c66'],
  [3.95, 0.06, near],
  [5, 0.08, near],
  [8, 0.1 + rise * 0.1, middle],
  [14, 0.15 + rise * 0.4, middle],
  [30, 0.3 + rise, far],
  [70, 0.6 + rise * 2, far],
  [150, 1 + rise * 2, far]
];
const FLOOR = land(MOSS, '#4f8a55', '#3d7751');
const HILL = land(MOSS, '#4f8a55', '#3d7751', 4);
const MEADOW = land('#83b060', '#8dbb66', '#4c8757');
/** The hill falls away beside the way. */
const VALLEY: readonly GroundPoint[] = [[3.4, -0.9, '#8d7a5c'], [3.95, -2.2, '#627d72'], [5, -4.5, '#4f7f62'], [8, -8, '#3f7757'], [14, -11, '#3f7757'], [30, -15, '#5b9477'], [70, -20, '#8fbda8'], [150, -22, '#a9cfbf']];
const TREETOPS: readonly GroundPoint[] = [3.4, 3.95, 5, 8, 14, 30, 70, 150].map((out, i): GroundPoint => [out, i === 0 ? -1.3 : -10.5, i > 4 ? '#5b9477' : '#2f6b52']);
const SWAMP: readonly GroundPoint[] = [3.4, 3.95, 5, 8, 14, 30, 70, 150].map((out, i): GroundPoint => [out, i === 0 ? -1.2 : i < 6 ? -1.8 : 0.4, i < 6 ? '#4d6f52' : '#3d7751']);

function underwood(put: Placer, side: -1 | 1, near = 5.2, far = 22): void {
  put.row('grass', side * 4.35, 1.3, { wobble: 0.35 });
  put.field('fern', side, near, far, 34, { size: 1.15 });
  put.field('shrub', side, near + 1, far, 9);
  put.field('grass', side, near, far, 40, { size: 1.2 });
}

function forest(put: Placer, side: -1 | 1, near = 11): void {
  put.field('tree', side, near, 30, 12, { size: 1.15 });
  put.field('giant', side, near + 3, 40, 8, { spread: 0.2 });
  put.field('treeFar', side, 30, 66, 12, { size: 1.9 });
}

/** Rain forest in the mist at the foot of a great mountain, inspired by Sabah. */
export const borneo: WorldPlan = {
  id: 'borneo',
  weather: {
    skyTop: '#5fb0c9',
    skyLow: '#eef6e6',
    fog: '#c0dfd0',
    fogFrom: 34,
    fogTo: 128,
    sun: '#fff2cc',
    sunStrength: 2.7,
    sunFrom: [-9, 15, 8],
    skyLight: '#d4f0ee',
    groundLight: '#6f9a68',
    ambient: 1.55,
    glow: { color: '#fff6d8', from: [-0.32, 0.3, -1], strength: 0.75 }
  },
  obstacles: { frame: '#5a3f2c', body: '#1f6670', cover: '#fbedcb', warning: '#f0592f', light: '#e9a45d' },
  blocks: ['timber', 'crates'],
  dust: '#dcc7a0',
  flecks: '#8fbf62',
  vista: 74,
  portrait: 72,
  track: { base: '#b48a62', middle: '#c49b71', line: '#fff6e0', edge: '#e2c79a', pattern: 'earth' },
  water: null,
  clouds: { color: '#ffffff', count: 8 },
  mist: { color: '#e6f4ec', count: 9 },
  props: {
    giant: { shape: () => giant(3, DEEP) },
    tree: { shape: () => tree(41, DEEP, 6.4) },
    treeFar: { shape: () => tree(43, DEEP, 7), hasShadow: false },
    fern: { shape: () => fern(5, LIGHT), sway: 0.05, hasShadow: false, isDense: true },
    grass: { shape: () => tuft(44, 9, 0.32, { stem: '#3f7f49', middle: '#74ad57', tip: '#cbe07f' }), sway: 0.12, hasShadow: false, isDense: true },
    shrub: { shape: () => shrub(12, LIGHT, '#ff9d6b') },
    banana: { shape: () => banana(4), sway: 0.012 },
    bamboo: { shape: () => bamboo(9), sway: 0.006 },
    fruitTree: { shape: () => fruitTree(LIGHT, '#f0683c') },
    flower: { shape: () => greatFlower('#d9493a', '#ffd9c4') },
    gate: { shape: () => timberGate(TIMBER, '#5f7a58', '#e9a45d'), hasShadow: false },
    lookout: { shape: () => lookout(TIMBER, '#5f7a58', '#3f5a42') },
    house: { shape: () => stiltHouse({ wall: '#c99a68', trim: '#7f5f42', roof: '#5f7a58', ridge: '#435c44', shutter: '#e9a45d' }) },
    shelter: { shape: () => shelter('#c79c56', '#7f5f42') },
    rocks: { shape: () => boulders('#8fa598', '#4f655b', 7) },
    ropes: { shape: () => ropes(TIMBER, '#e2c79a'), isLevel: true },
    railing: { shape: () => railing('#8d6b4a', '#c79c6b'), isLevel: true },
    girder: { shape: () => girder('#a08a6c', '#7a684f'), isLevel: true },
    fence: { shape: () => fence(TIMBER, '#a98360') },
    sign: { shape: () => wayMark('#225d49', '#fbedcb') },
    crate: { shape: () => crate('#c99a65', '#f0683c') },
    basket: { shape: () => basket('#d0a468', '#f0683c') },
    birds: { shape: () => birds(7, 5), hasShadow: false }
  },
  seam: { left: FLOOR, right: FLOOR },
  segments: [
    {
      name: 'forest gate',
      length: 62,
      left: FLOOR,
      right: FLOOR,
      place(put) {
        put.one('gate', 0, 12);
        put.one('house', -13, 24, Math.PI / 2);
        put.one('shelter', 9, 22, -0.5);
        put.one('sign', 4.6, 17);
        put.one('basket', 6.8, 25);
        put.one('banana', -7.8, 34, 1);
        put.one('rocks', 7.8, 40, 1);
        for (const side of [-1, 1] as const) {
          underwood(put, side);
          forest(put, side, 14);
        }
        put.one('giant', 9.8, 50, 1);
      }
    },
    {
      name: 'mountain view',
      length: 92,
      left: HILL,
      right: VALLEY,
      place(put) {
        put.row('railing', 3.62, 3, { from: 1.5, to: 90.5 });
        underwood(put, -1);
        put.field('tree', -1, 12, 30, 10, { size: 1.1 });
        put.field('giant', -1, 14, 34, 7);
        for (const along of [24, 58]) put.one('rocks', -7.4, along, along, 0.9);
        put.field('tree', 1, 16, 44, 26, { size: 1.2 });
        put.field('giant', 1, 26, 50, 7);
        put.one('birds', 15, 44);
        put.one('birds', 26, 70, 2);
      }
    },
    {
      name: 'canopy bridge',
      length: 58,
      left: TREETOPS,
      right: TREETOPS,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('railing', side * 3.62, 3, { from: 1.5, to: 8 });
          put.row('railing', side * 3.62, 3, { from: 49.5, to: 56.5 });
          put.row('ropes', side * 3.62, 3, { from: 10.5, to: 48 });
          put.row('girder', side * 3.6, 6, { from: 3, to: 55 });
          put.field('giant', side, 9, 34, 13, { from: 8, to: 52, spread: 0.12, size: 0.95 });
          put.field('tree', side, 8, 30, 14, { from: 8, to: 50, size: 1.4 });
        }
        put.one('birds', 9, 30);
      }
    },
    {
      name: 'orchard',
      length: 70,
      left: MEADOW,
      right: MEADOW,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('fence', side * 4.6, 3, { from: 8, to: 62 });
          put.row('grass', side * 4.2, 1.2, { wobble: 0.3 });
          for (const out of [8, 12.5, 17]) put.row('fruitTree', side * out, 6.2, { from: 6 + (out % 3), to: 65, wobble: 0.35 });
          put.field('grass', side, 5.4, 22, 50, { size: 1.2 });
          put.field('treeFar', side, 26, 60, 12, { size: 1.7 });
        }
        for (const [x, along] of [[5.6, 19], [6, 20.1], [-5.7, 33]] as const) put.one('crate', x, along, x);
        for (const [x, along] of [[-5.6, 34.4], [5.7, 45]] as const) put.one('basket', x, along);
      }
    },
    {
      name: 'raised walk',
      length: 60,
      left: SWAMP,
      right: SWAMP,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('railing', side * 3.62, 3, { from: 1.5, to: 58.5 });
          put.row('girder', side * 3.6, 6, { from: 3, to: 57 });
          put.field('tree', side, 8, 28, 12, { from: 8, to: 52 });
          put.field('giant', side, 12, 34, 6, { from: 8, to: 52 });
          put.field('fern', side, 6, 20, 26, { from: 9, to: 51, size: 1.5 });
          put.field('rocks', side, 7, 22, 5, { from: 10, to: 50, size: 0.8 });
        }
      }
    },
    {
      name: 'clearing',
      length: 68,
      left: MEADOW,
      right: FLOOR,
      place(put) {
        put.one('lookout', -12, 34, 0.3);
        put.one('flower', 6.6, 22, 0.4, 1.1);
        put.one('flower', 8, 24.2, 1.5, 0.75);
        put.one('flower', -6.8, 47, 1, 0.9);
        put.one('bamboo', 9.4, 36);
        put.one('bamboo', 11, 39.4, 1.3);
        put.one('banana', -8, 15);
        put.one('rocks', -7.6, 26, 2, 0.8);
        put.one('giant', 10.6, 13, 0.4);
        put.one('giant', 11.4, 55, 2);
        for (const side of [-1, 1] as const) underwood(put, side);
        forest(put, 1, 14);
        put.field('tree', -1, 19, 34, 9, { size: 1.15 });
        put.field('treeFar', -1, 32, 66, 12, { size: 1.9 });
      }
    }
  ],
  horizon: () => {
    const sheet = new Sheet();
    massif(sheet, { at: 0.3, far: 222, height: 74, wide: 0.72, stone: '#9db5bd', forest: '#7fae9e', haze: '#d3e9db' });
    ridge(sheet, { far: 212, height: 27, rough: 0.7, top: '#8fbfae', low: '#d3e9db', seed: 7, kind: 'hills' });
    ridge(sheet, { far: 202, height: 18, rough: 0.6, top: '#6fa88f', low: '#c9e4d6', seed: 15, kind: 'hills' });
    ridge(sheet, { far: 158, height: 7, rough: 0.6, top: '#4f8f72', low: '#c0dfd0', seed: 23, kind: 'trees' });
    return sheet.build();
  }
};
