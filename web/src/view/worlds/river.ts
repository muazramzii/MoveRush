import { jetty, riverBoat } from './kit/boats';
import { boulders } from './kit/coast';
import { ridge } from './kit/far';
import { fern, giant, longhouse, lookout, timberGate } from './kit/forest';
import { shelter, stiltHouse } from './kit/houses';
import { bamboo, banana, coconut, shrub, tree, tuft, type Leaves } from './kit/plants';
import { lamp } from './kit/railway';
import { Sheet } from './kit/sheet';
import { basket, birds, clothesline, fence, girder, jar, railing } from './kit/things';
import type { GroundPoint, Placer, WorldPlan } from './plan';

const LEAVES: Leaves = { stem: '#27604f', middle: '#4a8f5c', tip: '#cfd879' };
const TIMBER = '#845f42';
const CREAM = '#f7e4c5';
const AMBER = '#ecb35e';

const land = (near: string, middle: string, far: string, rise = 0): readonly GroundPoint[] => [
  [3.4, 0.02, '#c9a274'],
  [3.95, 0.05, near],
  [5, 0.05, near],
  [8, 0.08, middle],
  [13, 0.1 + rise * 0.3, middle],
  [30, 0.2 + rise, far],
  [70, 0.5 + rise * 2, far],
  [150, 0.8 + rise * 2, far]
];
const BANK = land('#97ae5c', '#7fa258', '#4d8361');
const YARD = land('#b9b069', '#cfae78', '#5f8f60');
const HILL = land('#97ae5c', '#7fa258', '#4d8361', 5);
/** The river lies on the right for most of the way. */
const RIVER: readonly GroundPoint[] = [[3.4, 0, '#c9a274'], [3.95, -0.2, '#97ae5c'], [5, -0.55, '#8c8a5a'], [8, -1.8, '#6f7a5c'], [13, -2.4, '#4d6f5c'], [30, -2.4, '#4d6f5c'], [44, 0.6, '#5f9468'], [150, 1.2, '#5f9468']];
const WIDE: readonly GroundPoint[] = [3.4, 3.95, 5, 8, 13, 30, 70, 150].map((out, i): GroundPoint => [out, i === 0 ? -1.2 : -2.4, '#4d6f5c']);
const seamRight: readonly GroundPoint[] = [...BANK.slice(0, 4), [13, -0.9, '#6f7a5c'], [30, -2.4, '#4d6f5c'], [70, 0.8, '#5f9468'], [150, 1.2, '#5f9468']];

function bank(put: Placer, side: -1 | 1, far = 20): void {
  put.row('grass', side * 4.3, 1.2, { wobble: 0.35 });
  put.field('grass', side, 5.2, far, 50, { size: 1.2 });
  put.field('fern', side, 5.6, far, 16, { size: 1.1 });
}

function woods(put: Placer, side: -1 | 1, near = 13): void {
  put.field('tree', side, near, 32, 12, { size: 1.1 });
  put.field('giant', side, near + 5, 42, 6);
  put.field('treeFar', side, 34, 66, 11, { size: 1.8 });
}

function reeds(put: Placer, side: -1 | 1, from = 10, to = put.length - 10): void {
  put.field('reed', side, 5.4, 8.4, 34, { from, to, size: 1.1 });
}

/** A broad river at sunrise with a long house on its bank, inspired by Sarawak. */
export const river: WorldPlan = {
  id: 'river',
  weather: {
    skyTop: '#5aa0bd',
    skyLow: '#ffdfa6',
    fog: '#f0d9ae',
    fogFrom: 44,
    fogTo: 132,
    sun: '#ffdf9f',
    sunStrength: 2.9,
    sunFrom: [-10, 12, 8],
    skyLight: '#d5e8ee',
    groundLight: '#a99a64',
    ambient: 1.45,
    glow: { color: '#fff0bf', from: [0.4, 0.14, -1], strength: 1 }
  },
  obstacles: { frame: '#4f3527', body: '#256f78', cover: '#fff0d0', warning: '#ee5230', light: '#ecb35e' },
  blocks: ['timber', 'barrels'],
  dust: '#ead2a2',
  flecks: '#9fbf5f',
  vista: 74,
  portrait: 74,
  track: { base: '#b98658', middle: '#c9966a', line: '#fff6e0', edge: TIMBER, pattern: 'planks' },
  water: { level: -0.95, deep: '#398b94', shine: '#ffe6b5' },
  clouds: { color: '#fff3dc', count: 9 },
  mist: { color: '#fbecc9', count: 6 },
  props: {
    longhouse: { shape: () => longhouse({ wall: '#c08a5a', post: '#6b4a34', roof: '#8c6a48', ridge: '#66492f', panel: ['#c9543c', CREAM] }) },
    house: { shape: () => stiltHouse({ wall: '#d3a06c', trim: '#6b4a34', roof: '#7d5f43', ridge: '#5a4230', shutter: '#398b94' }) },
    gate: { shape: () => timberGate('#7a563b', '#8c6a48', AMBER), hasShadow: false },
    lookout: { shape: () => lookout('#7a563b', '#8c6a48', '#66492f') },
    shelter: { shape: () => shelter('#c79c56', '#7a563b') },
    jetty: { shape: () => jetty('#c4935f', '#7a563b') },
    boat: { shape: () => riverBoat({ hull: '#8a5a3a', band: '#c9543c', inside: '#c79a6b', cabin: '#6b4a34' }), sway: 0.008, floats: 0.16, hasShadow: false },
    boatOpen: { shape: () => riverBoat({ hull: '#2f7a7d', band: CREAM, inside: '#c79a6b', cabin: '#6b4a34' }, false), sway: 0.008, floats: 0.16, hasShadow: false },
    giant: { shape: () => giant(6, LEAVES, 12) },
    tree: { shape: () => tree(51, LEAVES, 5.8) },
    treeFar: { shape: () => tree(53, LEAVES, 7), hasShadow: false },
    palm: { shape: () => coconut(3, 6.6), sway: 0.0035 },
    banana: { shape: () => banana(6), sway: 0.012 },
    bamboo: { shape: () => bamboo(11), sway: 0.006 },
    fern: { shape: () => fern(8, LEAVES), sway: 0.05, hasShadow: false, isDense: true },
    reed: { shape: () => tuft(55, 12, 1.15, { stem: '#4f7f4f', middle: '#93ab58', tip: '#ecd58a' }, 0.3), sway: 0.05, hasShadow: false, isDense: true },
    grass: { shape: () => tuft(54, 9, 0.32, { stem: '#5a8747', middle: '#9ab458', tip: '#e2dc8a' }), sway: 0.12, hasShadow: false, isDense: true },
    shrub: { shape: () => shrub(15, LEAVES, '#ffb75e') },
    rocks: { shape: () => boulders('#a8a08c', '#66614f', 9) },
    clothes: { shape: () => clothesline(['#c9543c', AMBER, CREAM, '#398b94']), sway: 0.02 },
    jar: { shape: () => jar('#8a4f34') },
    basket: { shape: () => basket('#d0a468', AMBER) },
    lamp: { shape: () => lamp('#4f3527'), isLevel: true },
    fence: { shape: () => fence('#7a563b', '#b58a5c') },
    railing: { shape: () => railing('#8a6544', '#d3a06c'), isLevel: true },
    girder: { shape: () => girder('#a98a62', '#7f664a'), isLevel: true },
    birds: { shape: () => birds(8, 5), hasShadow: false }
  },
  seam: { left: BANK, right: seamRight },
  segments: [
    {
      name: 'forest gateway',
      length: 60,
      left: BANK,
      right: BANK,
      place(put) {
        put.one('gate', 0, 13);
        for (const side of [-1, 1] as const) {
          bank(put, side);
          woods(put, side, 12);
          put.row('shrub', side * 6.6, 7, { from: 5, wobble: 0.6 });
        }
        put.one('bamboo', -9, 24);
        put.one('bamboo', 9.4, 36, 1);
        put.one('banana', 7.8, 26);
        put.one('jar', 5.6, 17);
        put.one('jar', -5.6, 17.4, 0, 0.85);
      }
    },
    {
      name: 'long house at the river',
      length: 94,
      left: YARD,
      right: RIVER,
      place(put) {
        put.row('fence', 4, 3, { from: 8, to: 87 });
        put.one('longhouse', -14.5, 32, Math.PI / 2);
        put.one('longhouse', -15, 68, Math.PI / 2);
        put.one('jar', -7.8, 20);
        put.one('jar', -8.3, 20.8, 0, 0.8);
        put.one('clothes', -8, 50, 0.05);
        put.one('basket', -6.4, 44);
        for (const along of [14, 51, 86]) put.one('palm', -9.6, along, along);
        put.row('grass', -4.3, 1.2, { wobble: 0.35 });
        reeds(put, 1);
        put.one('jetty', 9.6, 40, Math.PI / 2);
        put.one('boat', 14.4, 36.4, 0.1);
        put.one('boatOpen', 17, 55, -0.5);
        put.one('boat', 23, 72, 0.4);
        put.field('tree', 1, 46, 64, 16, { size: 1.3 });
        put.field('giant', 1, 48, 66, 6);
        put.field('tree', -1, 24, 40, 12, { size: 1.1 });
        put.field('treeFar', -1, 40, 66, 9, { size: 1.8 });
        put.one('birds', 18, 58);
      }
    },
    {
      name: 'broad boardwalk',
      length: 62,
      left: WIDE,
      right: WIDE,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('railing', side * 3.62, 3, { from: 1.5, to: 60.5 });
          put.row('girder', side * 3.6, 6, { from: 3, to: 59 });
          put.one('lamp', side * 4.4, side < 0 ? 18 : 42, side > 0 ? Math.PI : 0);
          put.one('shrub', side * 7, 58);
          put.one('palm', side * 9.6, side < 0 ? 2 : 59, side);
        }
        put.one('boat', -11, 26, 0.5);
        put.one('boatOpen', 10.4, 22, -0.4);
        put.one('boatOpen', -19, 44, 1.2);
        put.one('boat', 22, 40, 1.9);
        put.one('birds', -10, 34);
      }
    },
    {
      name: 'riverside path',
      length: 72,
      left: HILL,
      right: RIVER,
      place(put) {
        put.row('fence', 4, 3, { from: 8, to: 65 });
        bank(put, -1, 18);
        woods(put, -1);
        reeds(put, 1);
        for (const along of [20, 47]) put.one('rocks', 7.8, along, along, 0.7);
        put.one('rocks', -7.6, 34, 1, 0.9);
        put.one('boat', 16, 32, 0.3);
        put.one('boatOpen', 25, 52, 2);
        put.field('tree', 1, 46, 64, 14, { size: 1.3 });
        put.field('giant', 1, 48, 66, 5);
        put.row('shrub', -6.4, 9, { from: 7, wobble: 0.7 });
      }
    },
    {
      name: 'village clearing',
      length: 66,
      left: YARD,
      right: YARD,
      place(put) {
        put.one('house', -13, 18, Math.PI / 2);
        put.one('house', 13.4, 33, -Math.PI / 2);
        put.one('house', -13.4, 47, Math.PI / 2 - 0.1);
        put.one('shelter', 8.6, 15, -0.6);
        put.one('clothes', 8.8, 49, 0.2);
        put.one('banana', -8, 31);
        put.one('banana', 8.8, 57, 1);
        put.one('basket', 6.2, 21);
        put.one('jar', -7.2, 38.6);
        for (const side of [-1, 1] as const) {
          put.row('grass', side * 4.3, 1.2, { wobble: 0.35 });
          put.field('grass', side, 6, 20, 30, { size: 1.2 });
          put.field('palm', side, 17, 32, 6);
          woods(put, side, 21);
        }
      }
    },
    {
      name: 'overlook',
      length: 68,
      left: BANK,
      right: WIDE,
      place(put) {
        put.row('railing', 3.62, 3, { from: 1.5, to: 66.5 });
        put.row('girder', 3.6, 6, { from: 3, to: 65 });
        put.one('lookout', -11, 30, 0.2);
        put.one('rocks', -8.4, 42, 2, 1.1);
        put.one('bamboo', -9.4, 53);
        bank(put, -1);
        woods(put, -1, 16);
        put.one('boatOpen', 12, 24, 0.2);
        put.one('boat', 20, 46, -0.7);
        put.one('birds', 14, 36);
      }
    }
  ],
  horizon: () => {
    const sheet = new Sheet();
    ridge(sheet, { far: 214, height: 34, rough: 0.7, top: '#a9bfae', low: '#f3dfb4', seed: 31, kind: 'hills' });
    ridge(sheet, { far: 206, height: 21, rough: 0.6, top: '#8fae93', low: '#f0d9ae', seed: 17, kind: 'hills' });
    ridge(sheet, { far: 160, height: 7.5, rough: 0.6, top: '#6f9a6f', low: '#e9d3a2', seed: 29, kind: 'trees' });
    return sheet.build();
  }
};
