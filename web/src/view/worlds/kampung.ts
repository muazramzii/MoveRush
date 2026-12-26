import { skyline } from './kit/far';
import { shelter, stall, stiltHouse } from './kit/houses';
import { BROAD, bamboo, banana, coconut, paddy, shrub, tree, tuft, type Leaves } from './kit/plants';
import { bufferStop, carriage, lamp, rails } from './kit/railway';
import { basket, bicycle, birds, cables, clothesline, crate, fence, girder, hangingPlants, jar, railing, stones, utilityPole, wayMark } from './kit/things';
import type { GroundPoint, Placer, WorldPlan } from './plan';

const RICE: Leaves = { stem: '#3f7f3c', middle: '#6fae4c', tip: '#c3dd73' };
const SHADE: Leaves = { stem: '#235646', middle: '#337b50', tip: '#8cc063' };
const LAWN = '#6fae52';
const EARTH = '#d7b483';

const land = (verge: string, middle: string, far: string, level = 0): readonly GroundPoint[] => [
  [3.4, 0.02, '#cdab7c'],
  [3.95, 0.04, verge],
  [4.7, 0.03, verge],
  [6, level, middle],
  [14, level, middle],
  [34, level, far],
  [70, level, far],
  [150, level, far]
];

const GARDEN = land(LAWN, '#79b558', '#5c9c50');
const YARD = land('#8dbb5e', EARTH, '#66a452');
const FIELD = land(LAWN, '#5d8f49', '#79ad50', -0.55);
const CANAL: readonly GroundPoint[] = [3.4, 3.95, 4.7, 6, 14, 34, 70, 150].map((out, i): GroundPoint => [out, i === 0 ? -1.4 : -2, i < 3 ? '#8a7a5c' : '#4f7d63']);

function garden(put: Placer, side: -1 | 1): void {
  put.row('grass', side * 4.3, 1.2, { wobble: 0.35 });
  put.row('fence', side * 4.75, 3, { from: 9, to: put.length - 8 });
  put.row('flowers', side * 5.7, 5.2, { from: 7, wobble: 0.6 });
}

function poles(put: Placer, x: number, places: readonly number[]): void {
  places.forEach((along, i) => {
    put.one('pole', x, along);
    if (i + 1 < places.length) put.one('cables', x, along);
  });
}

function meadow(put: Placer, side: -1 | 1, near = 5.4): void {
  put.field('grass', side, near, 40, 90, { size: 1.2 });
  put.field('stones', side, near + 1, 36, 7);
}

/** A leafy village in the morning, inspired by the villages of Selangor. */
export const kampung: WorldPlan = {
  id: 'kampung',
  weather: {
    skyTop: '#3f9fd6',
    skyLow: '#dff3ee',
    fog: '#cfeade',
    fogFrom: 46,
    fogTo: 130,
    sun: '#fff0cc',
    sunStrength: 2.9,
    sunFrom: [-9, 15, 9],
    skyLight: '#d3efff',
    groundLight: '#7fae5e',
    ambient: 1.4,
    glow: { color: '#ffffff', from: [-0.45, 0.5, -1], strength: 0.55 }
  },
  obstacles: { frame: '#3c2f2a', body: '#2b5f8a', cover: '#fff0d1', warning: '#f0573d', light: '#e0a860' },
  blocks: ['cart', 'crates'],
  dust: '#e6cda0',
  flecks: '#83c063',
  vista: 4,
  portrait: 6,
  track: { base: '#d9a678', middle: '#e6b98b', line: '#ffffff', edge: '#fff0d1', pattern: 'pavers' },
  water: { level: -0.86, deep: '#2f8d95', shine: '#c9efe6' },
  clouds: { color: '#ffffff', count: 12 },
  props: {
    rice: { shape: () => paddy(21, RICE), sway: 0.06, hasShadow: false, isDense: true },
    riceFar: { shape: () => tuft(22, 14, 0.45, RICE, 0.75), hasShadow: false, isDense: true },
    grass: { shape: () => tuft(23, 9, 0.32, { stem: '#3f8443', middle: '#6fae4e', tip: '#c1de78' }), sway: 0.12, hasShadow: false, isDense: true },
    fence: { shape: () => fence('#fff0d1', '#ffffff') },
    palm: { shape: () => coconut(1), sway: 0.0035 },
    palmTall: { shape: () => coconut(8, 8.2), sway: 0.003 },
    banana: { shape: () => banana(), sway: 0.012 },
    bamboo: { shape: () => bamboo(), sway: 0.006 },
    tree: { shape: () => tree(3, SHADE, 5.6) },
    fruitTree: { shape: () => tree(9, BROAD, 4.2) },
    flowers: { shape: () => shrub(4, SHADE, '#ff7f8e') },
    shrub: { shape: () => shrub(6, SHADE, '#ffd75e') },
    houseWhite: { shape: () => stiltHouse({ wall: '#fff0d1', trim: '#b98a5c', roof: '#b4523a', ridge: '#8a3b2b', shutter: '#2f8d86' }) },
    houseTeal: { shape: () => stiltHouse({ wall: '#7fc0b2', trim: '#fff0d1', roof: '#7a4a38', ridge: '#5b352a', shutter: '#fe9c54' }, true) },
    houseWood: { shape: () => stiltHouse({ wall: '#b9835a', trim: '#6f4a33', roof: '#4f7178', ridge: '#39555c', shutter: '#f3cf6b' }) },
    shelter: { shape: () => shelter('#fe9c54', '#b4523a') },
    stallRed: { shape: () => stall(['#fe9c54', '#fff0d1'], ['#ff8a3c', '#f2c230', '#d94a3a']) },
    stallBlue: { shape: () => stall(['#2f8d95', '#fff0d1'], ['#8bbf3f', '#ff8a3c', '#7d3f73']) },
    crate: { shape: () => crate('#c99a65', '#ff9a45') },
    crateGreen: { shape: () => crate('#b98a55', '#9cc845') },
    basket: { shape: () => basket('#d0a468', '#d6503c') },
    jar: { shape: () => jar('#2f7f82') },
    clothes: { shape: () => clothesline(['#ff8f6b', '#6fc3bd', '#fff0d1', '#f3cf6b', '#7a8fd0']), sway: 0.02 },
    bicycle: { shape: () => bicycle('#d9483b') },
    pots: { shape: () => hangingPlants('#3f8f4c', '#ff7f8e') },
    pole: { shape: utilityPole },
    cables: { shape: () => cables(22), hasShadow: false },
    stop: { shape: bufferStop },
    stones: { shape: () => stones('#b9b3a2') },
    sign: { shape: () => wayMark('#fff0d1', '#d9483b') },
    lamp: { shape: () => lamp('#235646') },
    rails: { shape: rails },
    carriage: { shape: () => carriage({ body: '#e6533c', band: '#fff0d1', roof: '#fff0d1' }) },
    railing: { shape: () => railing('#fff0d1', '#fe9c54'), isLevel: true },
    girder: { shape: () => girder('#e0cba2', '#a98f6c'), isLevel: true },
    birds: { shape: () => birds(7, 4), hasShadow: false }
  },
  seam: { left: GARDEN, right: GARDEN },
  segments: [
    {
      name: 'village street',
      length: 70,
      left: YARD,
      right: GARDEN,
      place(put) {
        put.row('rails', -7, 6, { from: 3, to: 58 });
        put.one('stop', -7, 60);
        // Half the size of a real train: it takes fruit to the market.
        for (const [along, size] of [[22, 0.62], [27.6, 0.62], [33.2, 0.62]] as const) put.one('carriage', -7, along, 0, size);
        put.one('houseTeal', -15.5, 14, Math.PI / 2);
        put.one('houseWood', -16, 37, Math.PI / 2 + 0.1);
        put.one('houseWhite', 12.6, 11, -Math.PI / 2);
        put.one('houseTeal', 13.4, 32, -Math.PI / 2 - 0.1);
        put.one('houseWood', 13, 53, -Math.PI / 2 + 0.08);
        garden(put, 1);
        put.row('grass', -4.3, 1.2, { wobble: 0.3 });
        poles(put, -4.7, [9, 31, 53]);
        meadow(put, 1);
        meadow(put, -1, 12);
        put.one('clothes', 9.2, 21.5, 0.2);
        put.one('bicycle', 6.7, 6.4, 0.6);
        put.one('banana', 8.2, 42);
        put.one('jar', 7.7, 28);
        put.one('jar', 8.3, 28.6, 0, 0.8);
        put.one('palmTall', 8, 62.5, 2);
        put.one('fruitTree', -11.4, 50);
        put.field('palm', 1, 19, 40, 9);
        put.field('tree', -1, 21, 42, 9);
      }
    },
    {
      name: 'open fields',
      length: 88,
      left: FIELD,
      right: FIELD,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.plot('rice', side, 6.7, 14, [1.36, 2.12]);
          put.plot('rice', side, 16, 26, [2.3, 3.4], { size: 1.45 });
          put.plot('riceFar', side, 28, 50, [4.4, 5.2], { size: 2.4 });
          put.row('grass', side * 4.4, 1.1, { wobble: 0.35 });
          put.row('fence', side * 4, 9, { from: 6, to: 82 });
        }
        put.one('houseWhite', -24, 44, 0.8);
        put.one('palmTall', -29, 42, 1);
        put.one('palm', -20.4, 48, 3);
        put.one('shelter', 11.6, 34, -0.5);
        put.one('banana', 14.4, 36);
        put.one('birds', 14, 58);
        put.one('birds', -20, 76);
        put.field('palm', 1, 40, 80, 12, { size: 1.2 });
        put.field('tree', -1, 42, 80, 10, { size: 1.2 });
      }
    },
    {
      name: 'palm path',
      length: 62,
      left: GARDEN,
      right: GARDEN,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('palm', side * 8.2, 8.5, { from: side < 0 ? 4 : 8, wobble: 0.5 });
          put.row('grass', side * 4.3, 1, { wobble: 0.4 });
          put.row('flowers', side * 5.2, 4.6, { from: 3, wobble: 0.5 });
          put.field('palmTall', side, 11, 34, 10);
          put.field('banana', side, 9, 20, 6);
          put.field('shrub', side, 8, 24, 12);
          meadow(put, side);
        }
        put.one('houseWood', -15, 33, Math.PI / 2 - 0.2);
        put.one('bamboo', 9.6, 23);
        put.one('bamboo', 11.2, 26.5, 1.4);
        put.one('lamp', -4.6, 30, 0);
        put.one('sign', 4.5, 13);
      }
    },
    {
      name: 'irrigation bridge',
      length: 46,
      left: CANAL,
      right: CANAL,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('railing', side * 3.62, 3, { from: 2, to: 44 });
          put.row('girder', side * 3.6, 6, { from: 3.5, to: 42 });
          put.one('palm', side * 7.6, side < 0 ? 3 : 42, side);
          put.field('shrub', side, 6, 26, 7, { to: 5 });
          put.field('shrub', side, 6, 26, 7, { from: 41 });
          put.field('tree', side, 16, 50, 5, { from: 39 });
        }
        put.one('bamboo', -8.4, 41.6);
        put.one('birds', -10, 22);
      }
    },
    {
      name: 'market',
      length: 60,
      left: YARD,
      right: YARD,
      place(put) {
        for (const [i, along] of [9, 13.6, 18.2, 27, 31.6, 41, 45.6].entries()) {
          put.one(i % 2 === 0 ? 'stallRed' : 'stallBlue', -7.4, along, Math.PI / 2);
          put.one(i % 2 === 0 ? 'stallBlue' : 'stallRed', 7.4, along + 2.6, -Math.PI / 2);
        }
        for (const [x, along] of [[-5.4, 23], [-5.5, 24], [5.4, 34], [5.6, 50.5]] as const) put.one('crate', x, along, x);
        for (const [x, along] of [[-5.5, 36.6], [5.5, 6.6], [5.4, 35.1]] as const) put.one('crateGreen', x, along, x);
        for (const [x, along] of [[5.5, 24.6], [6.2, 25.2], [-5.6, 37.6]] as const) put.one('basket', x, along);
        put.one('houseTeal', -15, 22, Math.PI / 2);
        put.one('houseWhite', 15.2, 26, -Math.PI / 2);
        put.one('houseWood', -15.4, 43, Math.PI / 2 + 0.1);
        for (const side of [-1, 1] as const) meadow(put, side, 9);
        for (const along of [24, 38]) put.one('lamp', -4.6, along);
        for (const along of [14, 47]) put.one('pots', 5.2, along);
        put.one('bicycle', -5.3, 50.6, 0.3);
        put.row('grass', -4.25, 1.6, { wobble: 0.3 });
        put.row('grass', 4.25, 1.6, { wobble: 0.3 });
        put.field('palm', 1, 19, 40, 9);
        put.field('tree', -1, 20, 42, 9);
      }
    },
    {
      name: 'clearing',
      length: 66,
      left: GARDEN,
      right: land(LAWN, '#8cc062', '#5c9c50'),
      place(put) {
        put.one('tree', 11.6, 30, 0, 1.5);
        put.one('shelter', 8.8, 38.5, -0.9);
        put.one('jar', 7.2, 43);
        put.one('bicycle', 7.4, 33.4, 1.2);
        put.one('houseWhite', -13.4, 20, Math.PI / 2);
        put.one('clothes', -9.2, 31.4, -0.1);
        put.one('houseTeal', -14, 45, Math.PI / 2 - 0.12);
        garden(put, -1);
        put.row('grass', 4.35, 1.1, { wobble: 0.4 });
        put.row('shrub', 5.6, 7, { from: 8, wobble: 0.8 });
        poles(put, 5, [12, 34, 56]);
        meadow(put, -1);
        meadow(put, 1);
        put.one('banana', -8.2, 55);
        put.one('birds', 16, 20);
        put.field('palm', 1, 19, 44, 11);
        put.field('tree', -1, 21, 44, 9);
      }
    }
  ],
  horizon: () =>
    skyline([
      { far: 212, height: 30, rough: 0.6, top: '#9fcbd0', low: '#d6eee4', seed: 4, kind: 'hills' },
      { far: 204, height: 18, rough: 0.55, top: '#8cc0ac', low: '#cfeade', seed: 6, kind: 'hills' },
      { far: 192, height: 8, rough: 0.5, top: '#5f9f6f', low: '#b9dcc3', seed: 9, kind: 'trees' }
    ])
};
