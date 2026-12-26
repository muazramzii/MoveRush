import { skyline } from './kit/far';
import { harvestShed, shelter, stiltHouse } from './kit/houses';
import { BROAD, banana, coconut, paddy, shrub, tree, tuft, type Leaves } from './kit/plants';
import { bufferStop, carriage, hall, lamp, platform, rails } from './kit/railway';
import { basket, birds, cables, fence, girder, jar, railing, stones, strawStack, utilityPole, wayMark } from './kit/things';
import type { GroundPoint, Placer, WorldPlan } from './plan';

const GREEN: Leaves = { stem: '#4d7f35', middle: '#7fb04c', tip: '#c9dc72' };
const GOLD: Leaves = { stem: '#9c8a35', middle: '#d9b145', tip: '#f3d274' };
const TEAK = '#785842';
const CREAM = '#fce5a5';

/** Grass beside the track, a low bund and then the fields. */
const land = (verge: string, field: string, far: string, level = -0.3): readonly GroundPoint[] => [
  [3.4, 0.02, '#c9a672'],
  [3.95, 0.04, verge],
  [4.7, 0.02, verge],
  [5.3, level, field],
  [14, level, field],
  [34, level, far],
  [70, level, far],
  [150, level, far]
];

const VERGE = '#93b04f';
const RIPE = land(VERGE, '#c39a3c', '#e2b751');
const YOUNG = land(VERGE, '#6f8f45', '#8fae52', -0.52);
/** Every segment begins and ends in grass, so that a field may follow a village. */
const SEAM = land(VERGE, '#a5b355', '#d3b455', -0.12);
const YARD = land('#a9b25a', '#cdb07a', '#b7b55c', 0);
/** A canal crosses below the track: the banks come from the seams at both ends. */
const CANAL: readonly GroundPoint[] = [
  [3.4, -1.5, '#7d6a50'],
  [3.95, -1.7, '#7d6a50'],
  [4.7, -1.7, '#6b6a4a'],
  [5.3, -1.8, '#6b6a4a'],
  [14, -1.8, '#6b6a4a'],
  [34, -1.8, '#6b6a4a'],
  [70, -1.8, '#6b6a4a'],
  [150, -1.8, '#6b6a4a']
];

/** Rows close to the track, and larger plants further out where nobody sees the difference. */
function paddies(put: Placer, side: -1 | 1, kind: 'ripe' | 'young', near = 5.9, from = 0, to = put.length): void {
  put.plot(kind, side, near, near + 7, [1.36, 2.12], { from, to });
  put.plot(kind, side, near + 9, near + 19, [2.3, 3.4], { from, to, size: 1.45 });
  put.plot(`${kind}Far`, side, near + 21, near + 44, [4.4, 5.2], { from, to, size: 2.4 });
}

const verge = (put: Placer, side: -1 | 1, out = 4.35) => {
  put.row('grass', side * out, 1.1, { wobble: 0.35 });
  put.row('fence', side * 3.95, 9, { from: 6, to: put.length - 6 });
};

function poles(put: Placer, x: number, places: readonly number[]): void {
  places.forEach((along, i) => {
    put.one('pole', x, along);
    if (i + 1 < places.length) put.one('cables', x, along);
  });
}

/** Grass and stones where nothing is planted. */
function meadow(put: Placer, side: -1 | 1, far = 40, near = 5.2): void {
  put.field('grass', side, near, far, 90, { size: 1.15 });
  put.field('stones', side, near + 1, far, 9);
}

/** Golden rice fields in the first hour of the day, inspired by the plains of Kedah. */
export const sawah: WorldPlan = {
  id: 'sawah',
  weather: {
    skyTop: '#5bb4dc',
    skyLow: '#fde7b0',
    fog: '#f7dfa8',
    fogFrom: 48,
    fogTo: 132,
    sun: '#ffe1a3',
    sunStrength: 2.9,
    sunFrom: [-10, 13, 9],
    skyLight: '#cfe9f4',
    groundLight: '#c9a55a',
    ambient: 1.45,
    glow: { color: '#fff3c9', from: [0.34, 0.2, -1], strength: 0.95 }
  },
  obstacles: { frame: '#5b4030', body: '#1f6f78', cover: '#fff1cf', warning: '#f0573d', light: '#d9a94f' },
  blocks: ['cart', 'crates'],
  dust: '#ead09a',
  flecks: '#a9c452',
  vista: 74,
  portrait: 74,
  track: { base: '#c9946a', middle: '#d8a77b', line: '#fff8e6', edge: TEAK, pattern: 'earth' },
  water: { level: -0.44, deep: '#5f8f8a', shine: '#f3e3b6' },
  clouds: { color: '#fffaf0', count: 9 },
  props: {
    ripe: { shape: () => paddy(11, GOLD, '#e9b84e'), sway: 0.07, hasShadow: false, isDense: true },
    young: { shape: () => paddy(12, GREEN), sway: 0.06, hasShadow: false, isDense: true },
    ripeFar: { shape: () => tuft(13, 14, 0.5, GOLD, 0.75), hasShadow: false, isDense: true },
    youngFar: { shape: () => tuft(14, 14, 0.45, GREEN, 0.75), hasShadow: false, isDense: true },
    grass: { shape: () => tuft(15, 9, 0.34, { stem: '#6d8f3c', middle: '#97b54f', tip: '#d3dc7f' }), sway: 0.12, hasShadow: false, isDense: true },
    fence: { shape: () => fence(TEAK, '#a98360') },
    palm: { shape: () => coconut(1), sway: 0.0035 },
    palmTall: { shape: () => coconut(5, 7.8), sway: 0.003 },
    banana: { shape: () => banana(), sway: 0.012 },
    tree: { shape: () => tree(3, BROAD) },
    shrub: { shape: () => shrub(4, BROAD, '#fff3c0') },
    house: { shape: () => stiltHouse({ wall: '#c9986a', trim: '#7a5236', roof: '#a5533b', ridge: '#7f3d2d', shutter: '#2f7d78' }) },
    houseBlue: { shape: () => stiltHouse({ wall: '#efdcb4', trim: '#94704c', roof: '#5f7f86', ridge: '#46626a', shutter: '#c96a43' }, true) },
    shelter: { shape: () => shelter('#c9a052', '#8a5f38') },
    shed: { shape: () => harvestShed('#b0603f', '#87452f') },
    straw: { shape: strawStack },
    basket: { shape: () => basket() },
    jar: { shape: () => jar() },
    pole: { shape: utilityPole },
    cables: { shape: () => cables(22), hasShadow: false },
    stop: { shape: bufferStop },
    stones: { shape: () => stones('#b7a88c') },
    sign: { shape: () => wayMark('#1f6f78', CREAM) },
    rails: { shape: rails },
    carriage: { shape: () => carriage({ body: '#f3e4bd', band: '#e2703f', roof: '#2f7472' }) },
    platform: { shape: () => platform({ roof: '#a5533b', ridge: '#7f3d2d', post: '#2f6b68', floor: '#e6d5b0' }) },
    hall: { shape: () => hall({ roof: '#a5533b', ridge: '#7f3d2d', post: '#2f6b68', end: '#f6e6bf' }) },
    lamp: { shape: () => lamp('#2f6b68') },
    railing: { shape: () => railing('#fff1cf', '#2f6b68'), isLevel: true },
    girder: { shape: () => girder('#a98d6b', '#8b7052'), isLevel: true },
    birds: { shape: () => birds(9, 5), hasShadow: false }
  },
  seam: { left: SEAM, right: SEAM },
  segments: [
    {
      name: 'station',
      length: 66,
      left: YARD,
      right: YARD,
      place(put) {
        for (const along of [2, 10, 18]) put.one('hall', 0, along);
        put.row('rails', -6.6, 6, { from: 3, to: 58 });
        put.one('stop', -6.6, 60);
        for (const along of [8, 16, 24]) put.one('platform', -9.7, along);
        for (const along of [37.5, 46.4]) put.one('carriage', -6.6, along);
        put.one('house', 13, 13, -Math.PI / 2);
        put.one('houseBlue', 14.5, 33, -Math.PI / 2 + 0.12);
        put.one('banana', 8.4, 24);
        put.one('banana', 9.1, 44, 1);
        for (const along of [25, 39, 53]) put.one('lamp', 4.5, along, Math.PI);
        for (const along of [27, 28.1]) put.one('basket', 5.3, along);
        put.one('jar', 5.4, 20.6);
        put.one('jar', 6.1, 21.1, 0, 0.8);
        put.one('sign', 4.4, 47);
        put.row('shrub', 5.8, 5.5, { from: 32, wobble: 0.5 });
        meadow(put, 1);
        meadow(put, -1, 40, 12);
        put.field('tree', 1, 19, 40, 9);
        put.field('palm', -1, 15, 36, 10);
        put.one('palmTall', 7.4, 57, 2);
        put.one('palm', -11.8, 53, 0.4);
        put.row('grass', -4.4, 1.2, { from: 27, wobble: 0.4 });
        put.row('grass', 4.4, 1.2, { from: 22, wobble: 0.4 });
      }
    },
    {
      name: 'golden fields',
      length: 96,
      left: RIPE,
      right: RIPE,
      place(put) {
        for (const side of [-1, 1] as const) {
          paddies(put, side, 'ripe');
          verge(put, side);
        }
        put.one('shelter', 12.4, 38, -0.5);
        put.one('palm', 15.4, 41, 1);
        put.one('palmTall', -21, 58, 3);
        put.one('palm', -23.5, 62, 1.5);
        put.one('houseBlue', -27, 70, 0.9);
        put.one('birds', -14, 48);
        put.one('birds', 20, 80, 1);
        put.field('tree', -1, 40, 80, 9, { size: 1.25 });
        put.field('palm', 1, 36, 80, 12, { size: 1.2 });
      }
    },
    {
      name: 'embankment',
      length: 72,
      left: [[3.4, 0.02, '#c9a672'], [3.95, 0.1, VERGE], [4.7, 0.45, '#b3a27c'], [5.3, 0.5, '#b3a27c'], [8.6, 0.5, '#b3a27c'], [11, -0.3, '#87a34a'], [70, -0.3, '#dcb450'], [150, -0.3, '#dcb450']],
      right: YOUNG,
      place(put) {
        put.row('rails', -6.8, 6, { from: 12, to: 60 });
        put.one('stop', -6.8, 9.2, Math.PI);
        put.one('stop', -6.8, 62.8);
        for (const along of [21, 29.9, 38.8, 47.7]) put.one('carriage', -6.8, along);
        put.row('grass', -4.2, 1.1, { wobble: 0.25 });
        paddies(put, -1, 'ripe', 12.5);
        paddies(put, 1, 'young');
        verge(put, 1);
        poles(put, 5.15, [6, 28, 50]);
        put.one('shelter', 16, 52, -0.8);
        put.one('birds', 22, 34);
        put.field('palm', -1, 26, 60, 9, { size: 1.15 });
        put.field('tree', 1, 40, 80, 8, { size: 1.2 });
      }
    },
    {
      name: 'canal bridge',
      length: 48,
      left: CANAL,
      right: CANAL,
      place(put) {
        for (const side of [-1, 1] as const) {
          put.row('railing', side * 3.62, 3, { from: 1.5, to: 46.5 });
          put.row('girder', side * 3.6, 6, { from: 3, to: 45 });
          put.field('young', side, 5.4, 26, 16, { to: 7 });
          put.field('young', side, 5.4, 26, 16, { from: 41 });
          put.one('palm', side * 9, side < 0 ? 4 : 44, side * 1.1);
          put.one('shrub', side * 6, 42.5);
        }
        put.one('palmTall', -13, 45, 2.4);
        put.one('birds', 9, 24);
        put.field('tree', 1, 26, 70, 5, { from: 38 });
      }
    },
    {
      name: 'service lane',
      length: 68,
      left: YARD,
      right: land('#a9b25a', '#cdb07a', '#dcb450', 0),
      place(put) {
        put.one('houseBlue', -13, 15, Math.PI / 2);
        put.one('house', -13.6, 37, Math.PI / 2 - 0.15);
        put.one('house', 14, 25, -Math.PI / 2 + 0.1);
        put.one('shelter', 9.4, 47, -0.4);
        put.one('shed', -15, 57, Math.PI / 2);
        for (const side of [-1, 1] as const) {
          put.row('fence', side * 4.6, 3, { from: 9, to: 58 });
          put.row('grass', side * 4.15, 1.2, { wobble: 0.3 });
          put.row('shrub', side * 5.9, 6.5, { from: 10, wobble: 0.7 });
        }
        poles(put, 5.4, [8, 30, 52]);
        meadow(put, -1);
        meadow(put, 1, 22);
        for (const [x, along] of [[-8.2, 26], [8.6, 14], [9.2, 36], [-8.6, 47]] as const) put.one('banana', x, along, x);
        for (const along of [21, 22]) put.one('basket', -7.4, along);
        put.one('jar', -8, 42.4);
        put.field('palm', -1, 19, 38, 9);
        put.field('tree', 1, 20, 42, 9);
        put.plot('ripeFar', 1, 24, 50, [4.4, 5.2], { size: 2.4 });
      }
    },
    {
      name: 'harvest shed',
      length: 64,
      left: RIPE,
      right: YARD,
      place(put) {
        paddies(put, -1, 'ripe');
        verge(put, -1);
        put.one('shed', 11.4, 26, -Math.PI / 2);
        for (const [x, along, size] of [[7.4, 39, 1], [10.6, 41, 1.15], [8.2, 45.6, 0.85], [13.6, 46, 1]] as const) put.one('straw', x, along, 0, size);
        put.row('basket', 5.6, 1.3, { from: 17, to: 23, wobble: 0.2 });
        put.row('fence', 4.6, 3, { from: 9, to: 56 });
        put.row('grass', 4.15, 1.2, { wobble: 0.3 });
        put.one('sign', 4.4, 11);
        put.one('banana', 7.6, 53);
        put.one('palmTall', 9.6, 12, 2);
        meadow(put, 1);
        put.one('birds', -13, 30);
        put.field('palm', 1, 19, 44, 10);
        put.field('tree', -1, 40, 80, 8, { size: 1.2 });
      }
    }
  ],
  horizon: () =>
    skyline([
      { far: 214, height: 40, rough: 0.75, top: '#b9c8bd', low: '#f8e2b0', seed: 3, kind: 'rocks', from: -1.2, to: 0.12 },
      { far: 208, height: 24, rough: 0.6, top: '#c5cdb2', low: '#f8e2b0', seed: 8, kind: 'hills' },
      { far: 200, height: 13, rough: 0.55, top: '#a9ba8b', low: '#f4dda6', seed: 5, kind: 'hills' },
      { far: 190, height: 5.2, rough: 0.5, top: '#8ea562', low: '#ecd592', seed: 2, kind: 'trees' }
    ])
};
