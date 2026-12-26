import { dryingNets, fishingBoat, jetty, riverBoat, type BoatColors } from './kit/boats';
import { beacon, boulders, kite, pandan, sunshade, surf, WAVE, wetSand } from './kit/coast';
import { ridge } from './kit/far';
import { shelter, stall, stiltHouse } from './kit/houses';
import { BROAD, coconut, shrub, tuft } from './kit/plants';
import { lamp } from './kit/railway';
import { Sheet } from './kit/sheet';
import { basket, birds, clothesline, crate, fence, girder, railing } from './kit/things';
import type { GroundPoint, Placer, WorldPlan } from './plan';

const SAND = '#f0d6a8';
const WET = '#d9b98a';
const GRASS = '#8fbf6a';
const CORAL = '#e77e66';
const FOAM = '#fff6e6';

const land = (near: string, middle: string, far: string): readonly GroundPoint[] => [
  [3.4, 0.02, '#e9cf9f'],
  [3.95, 0.05, near],
  [5, 0.05, near],
  [8, 0.05, middle],
  [12, 0.05, middle],
  [26, 0.2, far],
  [70, 0.4, far],
  [150, 0.4, far]
];
const VILLAGE = land(SAND, '#ecd2a2', '#8dbb6c');
const DUNE = land('#e2cd97', GRASS, '#7ab068');
const BEACH: readonly GroundPoint[] = [[3.4, 0.02, '#e9cf9f'], [3.95, 0.02, SAND], [5, 0, SAND], [8, -0.16, SAND], [12, -0.62, WET], [26, -2.4, WET], [70, -3, '#2f8f9c'], [150, -3, '#2f8f9c']];
const SEA: readonly GroundPoint[] = [3.4, 3.95, 5, 8, 12, 26, 70, 150].map((out, i): GroundPoint => [out, i === 0 ? -1.3 : -3, '#2f8f9c']);

const BOATS: Readonly<Record<string, BoatColors>> = {
  boatRed: { hull: '#c94b3f', band: '#ffd76a', inside: '#c79a6b', cabin: '#fff3dd' },
  boatBlue: { hull: '#2b6fa8', band: '#ffffff', inside: '#c79a6b', cabin: '#ffcf7a' },
  boatGreen: { hull: '#2f8f7a', band: '#ff9a6b', inside: '#c79a6b', cabin: '#fff3dd' }
};

/** Where the beach meets the sea. */
const shore = (put: Placer, side: -1 | 1, from = 9, to = put.length - 9) => put.row('surf', side * 11.6, WAVE, { from: from + WAVE / 2, to, turn: side < 0 ? Math.PI : 0 });

function palms(put: Placer, side: -1 | 1, out: number, every: number): void {
  put.row('palm', side * out, every, { from: 4, wobble: 0.7 });
  put.row('palmTall', side * (out + 5), every * 1.4, { from: 9, wobble: 1.2 });
}

function dunes(put: Placer, side: -1 | 1, near = 5.4, far = 24): void {
  put.field('grass', side, near, far, 70, { size: 1.2 });
  put.field('pandan', side, near + 1.6, far, 9);
}

/** Turquoise sea and a village of fishing boats, inspired by Terengganu. */
export const coast: WorldPlan = {
  id: 'coast',
  weather: {
    skyTop: '#1f93cf',
    skyLow: '#ffe6d3',
    fog: '#d7eeea',
    fogFrom: 56,
    fogTo: 146,
    sun: '#fff1d6',
    sunStrength: 3,
    sunFrom: [-8, 14, 9],
    skyLight: '#cdefff',
    groundLight: '#e3c48e',
    ambient: 1.45,
    glow: { color: '#ffd9bd', from: [0.5, 0.06, -1], strength: 0.75 }
  },
  obstacles: { frame: '#1f4a5c', body: '#176a83', cover: '#fff3dd', warning: '#f0573d', light: '#f2bf6b' },
  blocks: ['dinghy', 'crates'],
  dust: '#f3dfb8',
  vista: 74,
  portrait: 74,
  track: { base: '#cf9f6e', middle: '#dcb081', line: '#ffffff', edge: '#fff3dd', pattern: 'planks' },
  water: { level: -0.6, deep: '#1f9fb0', shine: '#bff1e4' },
  clouds: { color: '#ffffff', count: 11 },
  props: {
    ...Object.fromEntries(Object.entries(BOATS).map(([name, colors]) => [name, { shape: () => fishingBoat(colors), sway: 0.006, floats: 0.32, hasShadow: false }])),
    beached: { shape: () => fishingBoat(BOATS['boatRed']!) },
    canoe: { shape: () => riverBoat({ hull: '#8a5a3a', band: CORAL, inside: '#c79a6b', cabin: '#8a6544' }, false) },
    surf: { shape: () => wetSand(WET), lights: surf, traffic: [0.5, WAVE], floats: 0, hasShadow: false },
    palm: { shape: () => coconut(2, 6), sway: 0.004 },
    palmTall: { shape: () => coconut(6, 8.4), sway: 0.0032 },
    pandan: { shape: () => pandan(), sway: 0.012 },
    grass: { shape: () => tuft(33, 9, 0.4, { stem: '#7f9a4f', middle: '#aebf68', tip: '#ece2a0' }), sway: 0.12, hasShadow: false, isDense: true },
    shrub: { shape: () => shrub(9, BROAD, '#ff8fa0') },
    houseCoral: { shape: () => stiltHouse({ wall: '#f0a288', trim: FOAM, roof: '#2f7f8c', ridge: '#1f5a68', shutter: '#fff0cf' }) },
    houseAqua: { shape: () => stiltHouse({ wall: '#9fdcd2', trim: FOAM, roof: '#b9604a', ridge: '#8a4335', shutter: CORAL }, true) },
    houseCream: { shape: () => stiltHouse({ wall: '#fdeccb', trim: '#b98a5c', roof: '#c98a4a', ridge: '#94612f', shutter: '#2f8f9c' }) },
    shelter: { shape: () => shelter('#cfa35c', '#94612f') },
    shadeCoral: { shape: () => sunshade([CORAL, FOAM]) },
    shadeAqua: { shape: () => sunshade(['#3fb8b4', FOAM]) },
    stall: { shape: () => stall([CORAL, FOAM], ['#ff9a45', '#8fc95a', '#ffd35c']) },
    nets: { shape: () => dryingNets('#2f8f9c') },
    jetty: { shape: () => jetty('#c99a68', '#8a6544') },
    kiteRed: { shape: () => kite('#e8573f', '#ffd35c', '#2b6fa8'), hasShadow: false },
    kiteBlue: { shape: () => kite('#2b6fa8', FOAM, CORAL), hasShadow: false },
    beacon: { shape: () => beacon(FOAM, CORAL) },
    rocks: { shape: () => boulders('#c9b59a', '#7f7466') },
    clothes: { shape: () => clothesline([CORAL, '#6fc3bd', FOAM, '#ffd35c']), sway: 0.02 },
    crate: { shape: () => crate('#c99a65') },
    basket: { shape: () => basket('#d0a468', '#9fc7d6') },
    lamp: { shape: () => lamp('#2f6b78'), isLevel: true },
    fence: { shape: () => fence(FOAM, '#ffffff') },
    railing: { shape: () => railing(FOAM, '#7fcfc8'), isLevel: true },
    girder: { shape: () => girder('#d9b98a', '#a98a62'), isLevel: true },
    birds: { shape: () => birds(9, 6), hasShadow: false }
  },
  seam: { left: DUNE, right: [...DUNE.slice(0, 5), ...BEACH.slice(5)] },
  segments: [
    {
      name: 'fishing village',
      length: 64,
      left: VILLAGE,
      right: VILLAGE,
      place(put) {
        put.one('houseCoral', -13, 14, Math.PI / 2);
        put.one('houseCream', -13.6, 33, Math.PI / 2 - 0.1);
        put.one('houseAqua', -13, 52, Math.PI / 2 + 0.08);
        put.one('houseAqua', 13.4, 20, -Math.PI / 2 - 0.08);
        put.one('houseCoral', 13.6, 48, -Math.PI / 2 + 0.1);
        put.one('beached', 9.6, 33.5, 0.5);
        put.one('canoe', -8.2, 24, 0.12);
        put.one('nets', 6, 10.5, 0.15);
        put.one('nets', -6.2, 42, -0.1);
        put.one('clothes', 8.6, 58, 0.3);
        for (const [x, along] of [[5.3, 26], [5.9, 26.8], [-5.4, 16]] as const) put.one('basket', x, along);
        for (const [x, along] of [[5.3, 41.6], [-5.6, 34.6]] as const) put.one('crate', x, along, x);
        for (const along of [20, 44]) put.one('lamp', -4.5, along);
        put.field('palm', -1, 18, 34, 9);
        put.field('palmTall', 1, 18, 36, 9);
        put.field('grass', 1, 5, 20, 30);
        put.field('grass', -1, 5, 20, 30);
      }
    },
    {
      name: 'sea view',
      length: 94,
      left: DUNE,
      right: BEACH,
      place(put) {
        palms(put, -1, 9.8, 9);
        dunes(put, -1);
        shore(put, 1);
        put.row('fence', 4.1, 3, { from: 9, to: 86 });
        for (const [i, along] of [18, 27, 42, 66].entries()) put.one(i % 2 === 0 ? 'shadeCoral' : 'shadeAqua', 7.6, along, i);
        put.one('boatRed', 21, 34, 0.5);
        put.one('boatBlue', 31, 52, -0.4);
        put.one('boatGreen', 24, 74, 2.6);
        put.one('boatRed', 48, 82, 1.2);
        put.one('kiteRed', 15, 50);
        put.one('kiteBlue', 24, 78);
        put.one('birds', 20, 60);
      }
    },
    {
      name: 'boardwalk',
      length: 60,
      left: SEA,
      right: SEA,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('railing', side * 3.62, 3, { from: 1.5, to: 58.5 });
          put.row('girder', side * 3.6, 6, { from: 3, to: 57 });
          put.one('palm', side * 9, side < 0 ? 2.4 : 57.6, side);
          put.row('lamp', side * 4.4, 40, { from: side < 0 ? 12 : 32, turn: side > 0 ? Math.PI : 0 });
        }
        put.one('boatGreen', -10.5, 21, 0.3);
        put.one('boatBlue', 12, 30, -0.35);
        put.one('boatRed', -17, 42, 1.1);
        put.one('boatBlue', 26, 48, 2);
        put.one('birds', -12, 28);
      }
    },
    {
      name: 'beach',
      length: 74,
      left: BEACH,
      right: VILLAGE,
      place(put) {
        shore(put, -1);
        put.row('fence', -4.1, 3, { from: 9, to: 66 });
        for (const [i, along] of [14, 24, 46, 57].entries()) put.one(i % 2 === 0 ? 'shadeAqua' : 'shadeCoral', -7.8, along, i + 1);
        put.one('canoe', -8.6, 35, 0.25);
        put.one('boatBlue', -24, 30, 0.8);
        put.one('boatGreen', -34, 56, -0.6);
        put.one('kiteBlue', -13, 44);
        for (const along of [12, 34, 56]) put.one('shelter', 8.4, along, -0.6);
        put.one('stall', 7.4, 22, -Math.PI / 2);
        put.one('stall', 7.4, 45, -Math.PI / 2);
        palms(put, 1, 12, 8);
        put.row('shrub', 6.4, 9, { from: 6, wobble: 0.6 });
        put.field('grass', 1, 9, 24, 40);
      }
    },
    {
      name: 'landing place',
      length: 68,
      left: VILLAGE,
      right: SEA,
      place(put) {
        put.row('railing', 3.62, 3, { from: 1.5, to: 66.5 });
        put.row('girder', 3.6, 6, { from: 3, to: 65 });
        for (const along of [20, 44]) {
          put.one('jetty', 7.6, along, Math.PI / 2);
          put.one('jetty', 13.6, along, Math.PI / 2);
        }
        put.one('boatRed', 9.6, 25, 1.57);
        put.one('boatGreen', 12, 37.5, 1.5);
        put.one('boatBlue', 9.4, 50, 1.62);
        put.one('boatRed', 25, 58, 0.4);
        put.one('houseCream', -14, 16, Math.PI / 2);
        put.one('houseAqua', -14, 48, Math.PI / 2);
        for (const along of [28, 33, 38]) put.one('stall', -7.6, along, Math.PI / 2);
        for (const [x, along] of [[-5.3, 23.4], [-5.6, 24.4], [-5.4, 43]] as const) put.one('crate', x, along, x);
        put.one('basket', -5.4, 41.8);
        put.one('nets', -5.8, 9.5);
        put.one('nets', -5.9, 57);
        put.field('palm', -1, 18, 36, 10);
        put.field('grass', -1, 9, 22, 26);
      }
    },
    {
      name: 'headland',
      length: 66,
      left: DUNE,
      right: BEACH,
      place(put) {
        put.one('beacon', -13, 38);
        put.one('rocks', -9.4, 30, 0.4, 1.1);
        put.one('rocks', -8.6, 47, 2, 0.8);
        for (const [x, along, size] of [[10.6, 16, 1], [13.4, 27, 1.5], [11.6, 39, 0.9], [15, 50, 1.7]] as const) put.one('rocks', x, along, along, size);
        shore(put, 1);
        put.row('fence', 4.1, 3, { from: 9, to: 58 });
        dunes(put, -1);
        put.row('palm', -9.8, 15, { from: 6, wobble: 0.8 });
        put.field('pandan', -1, 6, 11, 8);
        put.one('boatGreen', 30, 36, 1);
        put.one('birds', -8, 42);
      }
    }
  ],
  horizon: () => {
    const sheet = new Sheet();
    ridge(sheet, { far: 214, height: 17, rough: 0.7, top: '#8fc3cd', low: '#d7eeea', seed: 27, kind: 'rocks', from: 0.1, to: 1.2 });
    ridge(sheet, { far: 210, height: 24, rough: 0.65, top: '#a3cfcb', low: '#d7eeea', seed: 12, kind: 'hills', from: -1.25, to: -0.02 });
    ridge(sheet, { far: 196, height: 9, rough: 0.5, top: '#6fae8f', low: '#c3e4d4', seed: 22, kind: 'trees', from: -1.25, to: -0.05 });
    return sheet.build();
  }
};
