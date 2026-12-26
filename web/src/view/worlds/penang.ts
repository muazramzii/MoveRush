import { ferry, fishingBoat, jetty } from './kit/boats';
import { cityLamp } from './kit/city';
import { ridge } from './kit/far';
import { stiltHouse } from './kit/houses';
import { BROAD, coconut, shrub, tree, type Leaves } from './kit/plants';
import { Sheet } from './kit/sheet';
import { awning, flowerPots, SHOP, shophouse, type ShopPlan } from './kit/shophouses';
import { arcade, cafeTable, clockTower, foodCart, pennants, seaBridge, trishaw, umbrellas } from './kit/street';
import { basket, bicycle, birds, crate, girder, railing } from './kit/things';
import { mural } from './kit/town';
import type { GroundPoint, Placer, Prop, WorldPlan } from './plan';

const INDIGO = '#3c5c86';
const YELLOW = '#ffd471';
const JADE = '#358b78';
const BRICK = '#b75d50';
const IVORY = '#fae7c9';
const LEAVES: Leaves = { stem: '#256a4e', middle: '#4a9c5c', tip: '#a9d673' };

const land = (near: string, middle: string, far: string): readonly GroundPoint[] => [
  [3.4, 0.02, IVORY],
  [3.95, 0.05, near],
  [5, 0.05, near],
  [7, 0.05, middle],
  [14, 0.04, middle],
  [30, 0, far],
  [70, 0, far],
  [150, 0, far]
];
const STREET = land('#d9cdbb', '#c9bfb4', '#a9b08e');
const PLAZA = land('#d9cdbb', '#e6d3b0', '#86b06a');
/** The harbour, behind a wall. */
const SEA: readonly GroundPoint[] = [3.4, 3.95, 5, 7, 14, 30, 70, 150].map((out, i): GroundPoint => [out, i === 0 ? -1.2 : -2.6, '#2f6f8c']);

const SHOPS: Readonly<Record<string, ShopPlan>> = {
  shopIndigo: { wall: '#5f86b8', trim: IVORY, shutter: YELLOW, tiles: BRICK, accent: '#27416a', crown: 'arch', sign: 'BUKU', floors: 3 },
  shopYellow: { wall: YELLOW, trim: '#fffaf0', shutter: JADE, tiles: BRICK, accent: '#a34a3f', crown: 'steps', sign: 'TEH' },
  shopJade: { wall: '#5cb39d', trim: IVORY, shutter: '#fff0c4', tiles: BRICK, accent: '#1f5f52', crown: 'plain', floors: 3 },
  shopBrick: { wall: '#d07a69', trim: IVORY, shutter: INDIGO, tiles: '#8f4a40', accent: '#27416a', crown: 'arch', sign: 'TOPI' },
  shopIvory: { wall: '#fff0d6', trim: '#5f86b8', shutter: '#d9604f', tiles: BRICK, accent: INDIGO, crown: 'steps', sign: 'ROTI' }
};
const shops = Object.fromEntries(Object.entries(SHOPS).map(([name, plan]): [string, Prop] => [name, { shape: () => shophouse(plan) }]));
const NAMES = Object.keys(SHOPS);

function row(put: Placer, side: -1 | 1, out: number, from: number, count: number, first = 0): void {
  for (let i = 0; i < count; i++) put.one(NAMES[(first + i * 3) % NAMES.length]!, side * out, from + (i + 0.5) * SHOP.width, side * -Math.PI * 0.5);
}

function kerb(put: Placer, side: -1 | 1, from = 5, to = put.length - 4): void {
  put.row('pots', side * 5.4, 8.2, { from, to, turn: side > 0 ? Math.PI : 0, wobble: 0.15 });
  put.row('lamp', side * 4.4, 20, { from: from + 5, to });
}

function quay(put: Placer, side: -1 | 1): void {
  put.row('railing', side * 3.62, 3, { from: 1.5, to: put.length - 1.5 });
  put.row('girder', side * 3.6, 6, { from: 3, to: put.length - 3 });
}

/** Bright shop streets, painted walls and a harbour, inspired by George Town. */
export const penang: WorldPlan = {
  id: 'penang',
  weather: {
    skyTop: '#2f7fd0',
    skyLow: '#dff1f6',
    fog: '#cfe3ea',
    fogFrom: 54,
    fogTo: 142,
    sun: '#fff4d8',
    sunStrength: 3.1,
    sunFrom: [8, 15, 8],
    skyLight: '#d3e9ff',
    groundLight: '#c9b598',
    ambient: 1.45,
    glow: { color: '#ffffff', from: [0.35, 0.5, -1], strength: 0.5 }
  },
  obstacles: { frame: '#2a2f4a', body: '#8a3f7c', cover: '#fff3dc', warning: '#f04e37', light: '#ffc94d' },
  blocks: ['crates', 'cart'],
  dust: '#e3dccb',
  vista: 72,
  portrait: 73,
  track: { base: '#6f83a6', middle: '#8194b5', line: '#fff6dc', edge: YELLOW, pattern: 'pavers' },
  water: { level: -0.95, deep: '#2f86ad', shine: '#cdeef2' },
  clouds: { color: '#ffffff', count: 13 },
  props: {
    ...shops,
    muralSun: { shape: () => mural('sun', '#f3dfbd', ['#ff9b4a', YELLOW, INDIGO, '#5fa6c4']) },
    muralLeaves: { shape: () => mural('leaves', '#fff0d6', [JADE, '#6fbf7a', '#1f5f6a', '#ff8f6b']) },
    muralKite: { shape: () => mural('kite', '#7fb3d0', ['#e8573f', YELLOW, INDIGO, '#fffaf0']) },
    tower: { shape: () => clockTower('#fff0d6', JADE, '#2f6f8c') },
    arcade: { shape: () => arcade(IVORY, '#fffaf0', JADE), hasShadow: false },
    pennants: { shape: () => pennants(['#e8573f', YELLOW, '#fffaf0', JADE, INDIGO], 5.6), hasShadow: false },
    umbrellas: { shape: () => umbrellas(['#e8573f', YELLOW, '#5fb8c4', '#ff8fa0', JADE, '#8a6fc0'], 5.6), hasShadow: false },
    trishawBlue: { shape: () => trishaw('#2f7fc0', '#e8573f', YELLOW) },
    trishawJade: { shape: () => trishaw(JADE, INDIGO, '#fff0c4') },
    cart: { shape: () => foodCart('#d9604f', [YELLOW, '#fffaf0']) },
    table: { shape: () => cafeTable('#fff6e6', '#d9604f') },
    awningBlue: { shape: () => awning([INDIGO, '#fffaf0']) },
    awningYellow: { shape: () => awning(['#f2b134', '#fffaf0']) },
    pots: { shape: () => flowerPots(INDIGO, [LEAVES.stem, LEAVES.tip], '#ff8fa0') },
    bicycle: { shape: () => bicycle('#d9604f') },
    lamp: { shape: () => cityLamp('#2a3f5f') },
    railing: { shape: () => railing('#fffaf0', '#6fa3c0'), isLevel: true },
    girder: { shape: () => girder('#d6cdbd', '#a9a49a'), isLevel: true },
    ferry: { shape: () => ferry('#fff6e6', '#f2b134'), floats: 0.3, hasShadow: false },
    boat: { shape: () => fishingBoat({ hull: '#c94b3f', band: YELLOW, inside: '#c79a6b', cabin: '#fffaf0' }), sway: 0.006, floats: 0.32, hasShadow: false },
    pierHouse: { shape: () => stiltHouse({ wall: '#8fc4c0', trim: '#fffaf0', roof: '#b75d50', ridge: '#8f4a40', shutter: YELLOW }), floats: 0.5, hasShadow: false },
    jetty: { shape: () => jetty('#c4935f', '#7a563b'), floats: 0.1, hasShadow: false },
    tree: { shape: () => tree(61, BROAD, 5.6) },
    palm: { shape: () => coconut(5, 7), sway: 0.0032 },
    shrub: { shape: () => shrub(18, LEAVES, '#ff8fa0') },
    crate: { shape: () => crate('#c99a65', '#7fbf4f') },
    basket: { shape: () => basket('#d0a468', '#ff9a45') },
    birds: { shape: () => birds(8, 5), hasShadow: false }
  },
  seam: { left: STREET, right: STREET },
  segments: [
    {
      name: 'shop street',
      length: 62,
      left: STREET,
      right: STREET,
      place(put) {
        row(put, -1, 9.4, 5, 10);
        row(put, 1, 9.4, 5, 10, 2);
        for (const side of [-1, 1] as const) kerb(put, side, 8);
        put.row('pennants', 0, 12, { from: 14, to: 56 });
        put.one('trishawBlue', 5.4, 19, 0.3);
        put.one('trishawJade', -5.4, 35, -0.25);
        put.one('table', -5.6, 24.2);
        put.one('bicycle', 5.4, 44.4, 0.2);
      }
    },
    {
      name: 'harbour view',
      length: 92,
      left: STREET,
      right: SEA,
      place(put) {
        row(put, -1, 9.6, 6, 15, 1);
        kerb(put, -1, 9);
        quay(put, 1);
        for (const along of [22, 31]) put.one('pierHouse', 25, along, -Math.PI / 2);
        put.one('jetty', 19.6, 26.4, Math.PI / 2);
        put.one('ferry', 36, 62, 0.35);
        put.one('boat', 11.5, 35, 0.4);
        put.one('boat', 17.5, 51, -0.5);
        put.one('boat', 13, 77, 2.8);
        put.one('birds', 15, 48);
        put.field('tree', -1, 20, 46, 8, { size: 1.2 });
      }
    },
    {
      name: 'painted lane',
      length: 60,
      left: STREET,
      right: STREET,
      place(put) {
        const pictures = ['muralSun', 'muralLeaves', 'muralKite'];
        for (let i = 0; i < 6; i++) {
          put.one(pictures[i % 3]!, -7, 12 + i * 7.2, Math.PI / 2);
          put.one(pictures[(i + 1) % 3]!, 7, 12 + i * 7.2, -Math.PI / 2);
        }
        row(put, -1, 11.6, 6, 9, 3);
        row(put, 1, 11.6, 6, 9, 1);
        put.row('umbrellas', 0, 3.4, { from: 14, to: 48 });
        for (const [name, x, along, turn] of [['bicycle', -5.5, 19, 0.1], ['bicycle', 5.5, 33, 3], ['trishawBlue', -5.3, 41, 0.2], ['pots', 5.6, 15.5, Math.PI], ['pots', -5.7, 30, 0], ['pots', 5.6, 44.5, Math.PI]] as const) put.one(name, x, along, turn);
      }
    },
    {
      name: 'market street',
      length: 66,
      left: STREET,
      right: STREET,
      place(put) {
        row(put, -1, 11.8, 4, 11, 2);
        row(put, 1, 11.8, 4, 11, 4);
        for (const [i, along] of [11, 16, 28, 33, 45, 50].entries()) {
          put.one(i % 2 === 0 ? 'awningBlue' : 'awningYellow', -7, along, Math.PI / 2);
          put.one(i % 2 === 0 ? 'awningYellow' : 'awningBlue', 7, along + 4.6, -Math.PI / 2);
        }
        put.one('cart', -6.6, 22.4, Math.PI / 2);
        put.one('cart', 6.6, 27, -Math.PI / 2);
        put.one('cart', -6.6, 39.2, Math.PI / 2);
        for (const [x, along] of [[-5.6, 24.8], [5.7, 11.6], [5.7, 43.6], [-5.6, 56]] as const) put.one('table', x, along, x);
        for (const [x, along] of [[-5.1, 13.6], [5.2, 23], [-5.2, 47.6]] as const) put.one('crate', x, along, x);
        for (const [x, along] of [[5.3, 24], [-5.4, 36]] as const) put.one('basket', x, along);
        put.one('trishawJade', 5.5, 58.6, -0.3);
        put.row('pennants', 0, 13, { from: 12, to: 58 });
      }
    },
    {
      name: 'arcade',
      length: 60,
      left: STREET,
      right: STREET,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('arcade', side * 5.6, 6, { from: 9, to: 51 });
          row(put, side, 13, 4, 10, side + 1);
          put.row('pots', side * 7.4, 6, { from: 12, to: 48, turn: side > 0 ? Math.PI : 0 });
        }
        for (const [x, along] of [[-7.6, 21], [7.6, 33], [-7.6, 45]] as const) put.one('table', x, along);
        put.one('bicycle', 7.2, 21, 0.2);
      }
    },
    {
      name: 'clock square',
      length: 70,
      left: PLAZA,
      right: PLAZA,
      place(put) {
        put.one('tower', 12.5, 34, -0.3);
        row(put, -1, 15.6, 4, 12, 1);
        for (const along of [12, 24, 44, 56]) put.one('tree', -9.6, along, along, 0.9);
        for (const along of [10, 20, 50, 60]) put.one('palm', 10, along, along);
        put.row('shrub', 7.4, 5.4, { from: 6, wobble: 0.4 });
        for (const side of [-1, 1] as const) kerb(put, side, 9);
        put.one('trishawBlue', -6, 33, 0.7);
        put.one('trishawJade', -6.2, 36, 0.9);
        put.one('cart', -7, 50, Math.PI / 2);
        for (const [x, along] of [[-6.4, 47], [-6.6, 18]] as const) put.one('table', x, along);
        put.field('tree', 1, 20, 42, 12, { size: 1.2 });
        put.one('birds', 8, 40);
      }
    },
    {
      name: 'pier',
      length: 52,
      left: SEA,
      right: SEA,
      place(put) {
        quay(put, -1);
        quay(put, 1);
        for (const along of [17, 27, 37]) put.one('pierHouse', -14, along, Math.PI / 2);
        for (const along of [22, 32]) put.one('jetty', -9, along, Math.PI / 2);
        put.one('boat', 10.5, 20, 1.2);
        put.one('boat', 16, 34, 2.4);
        put.one('ferry', 40, 40, 1.2);
        put.one('birds', 9, 26);
      }
    }
  ],
  horizon: () => {
    const sheet = new Sheet();
    ridge(sheet, { far: 216, height: 30, rough: 0.6, top: '#8fb6cf', low: '#dbecef', seed: 33, kind: 'hills', from: -1.25, to: 0.02 });
    ridge(sheet, { far: 208, height: 17, rough: 0.6, top: '#7fae9f', low: '#cfe3ea', seed: 21, kind: 'hills', from: -1.25, to: -0.08 });
    ridge(sheet, { far: 214, height: 11, rough: 0.5, top: '#a5c6d6', low: '#dbecef', seed: 41, kind: 'hills', from: 0.62, to: 1.25 });
    seaBridge(sheet, { from: 0.03, to: 0.86, far: 206, height: 26, color: '#7f9dbb', haze: '#cfe3ea' });
    return sheet.build();
  }
};
