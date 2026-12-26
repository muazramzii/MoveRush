import { TRAFFIC, cityBoard, cityLamp, cityLampLight, cityName, headlights, planter, road, roadPosts, roofUnits, tower, towerLights, type TowerPlan } from './kit/city';
import { cityline } from './kit/cityline';
import { ridge } from './kit/far';
import { BROAD, shrub, tree, type Leaves } from './kit/plants';
import { rails } from './kit/railway';
import { Sheet } from './kit/sheet';
import { birds, girder, railing } from './kit/things';
import { cityPlatform, colorWall, flyover, flyoverLights, metro as train, metroLights, stationHall, stationHallLights } from './kit/transit';
import type { GroundPoint, Placer, Prop, WorldPlan } from './plan';

const CREAM = '#eaf5f4';
const AQUA = '#49d5db';
const ORANGE = '#ff9862';
const VIOLET = '#716bb7';
const STONE = '#c9d4de';
const LEAVES: Leaves = { stem: '#1f5a4f', middle: '#3f8f6d', tip: '#a3d68c' };

const ground = (near: string, middle: string, far: string): readonly GroundPoint[] => [
  [3.4, 0.02, STONE],
  [3.95, 0.02, near],
  [5, 0.02, near],
  [7, 0.02, middle],
  [14, 0.02, middle],
  [26, 0, far],
  [70, 0, far],
  [150, 0, '#3d5a7c']
];
const PLAZA = ground('#a9b8c8', '#8fa2b8', '#5c7694');
const LAWN = ground('#a9b8c8', '#4d8a6c', '#477a69');
/** The way runs high above the streets. */
const DEEP: readonly GroundPoint[] = [3.4, 3.95, 5, 7, 14, 26, 70, 150].map((out, i): GroundPoint => [out, i === 0 ? -1.2 : -7.5, i < 4 ? '#30506e' : i < 7 ? '#3a5b7d' : '#46658a']);

const TOWERS = {
  towerCream: { seed: 5, width: 9, depth: 8, height: 25, body: '#d9e4ec', glass: '#2c4d73', crown: 'garden' },
  towerViolet: { seed: 8, width: 7.5, depth: 7.5, height: 34, body: '#9a94d6', glass: '#33457c', crown: 'spire' },
  towerAqua: { seed: 11, width: 10.5, depth: 8, height: 18.5, body: '#8fd3d8', glass: '#28566f', crown: 'garden' },
  towerCoral: { seed: 14, width: 8, depth: 9, height: 29, body: '#f1b394', glass: '#3f4672', crown: 'steps' }
} as const satisfies Readonly<Record<string, TowerPlan>>;
const towers = Object.fromEntries(Object.entries(TOWERS).map(([name, plan]): [string, Prop] => [name, { shape: () => tower(plan), lights: () => towerLights(plan), hasShadow: false }]));

/** Rails on both sides of a bridge, and what carries it. */
function bridge(put: Placer): void {
  for (const side of [-1, 1] as const) {
    put.row('railing', side * 3.62, 3, { from: 1.5, to: put.length - 1.5 });
    put.row('girder', side * 3.6, 6, { from: 3, to: put.length - 3 });
  }
}

/** Buildings along one side, near ones first. */
function skyline(put: Placer, side: -1 | 1, places: readonly (readonly [tower: keyof typeof TOWERS, out: number, along: number])[]): void {
  for (const [name, out, along] of places) put.one(name, side * out, along, side * -Math.PI * 0.5);
}

/** Traffic below the bridge, with trees along it. */
function street(put: Placer, side: -1 | 1, places: readonly number[]): void {
  for (const along of places) {
    const turn = side < 0 ? 0 : Math.PI;
    put.one('road', side * 19.5, along, turn);
    put.one('roadPosts', side * 19.5, along, turn);
    put.row('tree', side * 13.6, 7, { from: along - 17, to: along + 18, wobble: 0.6 });
    put.row('treeTall', side * 26, 10, { from: along - 14, to: along + 18, wobble: 0.8 });
  }
}

function avenue(put: Placer, side: -1 | 1): void {
  put.row('tree', side * 8.4, 9, { from: 5, wobble: 0.4 });
  put.row('planter', side * 5.6, 12, { from: 8, to: put.length - 6 });
  put.row('lamp', side * 4.5, 16, { from: 13, to: put.length - 6 });
}

/** The city at the blue hour, seen from an invented line above the streets. Inspired by Kuala Lumpur. */
export const metro: WorldPlan = {
  id: 'metro',
  weather: {
    skyTop: '#1b4482',
    skyLow: '#8d9ad6',
    fog: '#8f8fc4',
    fogFrom: 52,
    fogTo: 142,
    sun: '#ffe0cf',
    sunStrength: 2.3,
    sunFrom: [-9, 13, 9],
    skyLight: '#bcd6ff',
    groundLight: '#8d86b8',
    ambient: 1.75,
    glow: { color: '#ffb58e', from: [0.12, -0.09, -1], strength: 1.15 }
  },
  obstacles: { frame: '#17324d', body: '#3d62c4', cover: CREAM, warning: '#ff6a4d', light: '#ffb27f' },
  blocks: ['wagon', 'panels'],
  dust: '#dfe7f2',
  vista: 78,
  portrait: 78,
  track: { base: '#6f86a6', middle: '#8299b8', line: '#ffffff', edge: AQUA, pattern: 'asphalt' },
  water: null,
  clouds: { color: '#e7b9b4', count: 10 },
  props: {
    ...towers,
    road: { shape: road, lights: () => headlights('#fff1c4', 1), traffic: [9, TRAFFIC], hasShadow: false },
    roadPosts: { shape: roadPosts, lights: () => headlights('#ff7d66', -1), traffic: [-7, TRAFFIC], hasShadow: false },
    railing: { shape: () => railing(CREAM, '#7fc9d6'), isLevel: true },
    girder: { shape: () => girder('#b9c8d6', '#8a9db4'), isLevel: true },
    rails: { shape: rails },
    train: { shape: () => train({ body: CREAM, band: ORANGE, glass: '#2d4866' }), lights: metroLights },
    trainBlue: { shape: () => train({ body: '#dbe6f5', band: VIOLET, glass: '#2d4866' }), lights: metroLights },
    hall: { shape: () => stationHall(CREAM, '#a9c9dc'), lights: () => stationHallLights('#fff1d4'), hasShadow: false },
    platform: { shape: () => cityPlatform('#dbe4ea', '#3f6b8c') },
    flyover: { shape: () => flyover('#c9d4de', '#97a8bb', ORANGE), lights: () => flyoverLights('#fff1d4'), hasShadow: false },
    wall: { shape: () => colorWall([AQUA, ORANGE, VIOLET, '#ffd471'], '#54708f') },
    lamp: { shape: () => cityLamp(), lights: () => cityLampLight() },
    planter: { shape: () => planter([LEAVES.stem, LEAVES.tip], CREAM, '#ffb27f') },
    tree: { shape: () => tree(17, LEAVES, 4.6) },
    treeTall: { shape: () => tree(23, BROAD, 6.6) },
    shrub: { shape: () => shrub(6, LEAVES, '#ffd471') },
    roofUnits: { shape: roofUnits },
    station: { shape: () => cityBoard(4.4), lights: () => cityName('BAYU') },
    garden: { shape: () => cityBoard(5.2), lights: () => cityName('TAMAN') },
    birds: { shape: () => birds(6, 4), hasShadow: false }
  },
  seam: { left: PLAZA, right: PLAZA },
  segments: [
    {
      name: 'transit hub',
      length: 70,
      left: PLAZA,
      right: PLAZA,
      place(put) {
        for (const along of [4, 12, 20, 28, 36]) put.one('hall', 0, along);
        put.row('rails', -6.9, 6, { from: 3, to: 66 });
        for (const along of [6, 14, 22, 30]) put.one('platform', -10.2, along);
        put.one('train', -6.9, 24);
        put.one('train', -6.9, 34.4);
        for (const along of [8, 16, 24, 32]) put.one('platform', 6, along, Math.PI);
        put.one('station', 5.6, 43, -0.25);
        put.row('planter', 5.4, 9, { from: 49 });
        for (const along of [44, 60]) put.one('lamp', -4.6, along);
        put.one('tree', 8.8, 48);
        put.one('treeTall', 10, 58);
        skyline(put, -1, [['towerAqua', 21, 12], ['towerCoral', 23, 34], ['towerCream', 21, 56]]);
        skyline(put, 1, [['towerViolet', 19, 18], ['towerCream', 21, 40], ['towerAqua', 24, 62]]);
      }
    },
    {
      name: 'skyline',
      length: 96,
      left: DEEP,
      right: DEEP,
      place(put) {
        bridge(put);
        for (const side of [-1, 1] as const) {
          put.row('lamp', side * 3.85, 24, { from: 14, to: 86 });
          street(put, side, [28, 68]);
        }
        skyline(put, -1, [['towerCream', 33, 16], ['towerViolet', 38, 36], ['towerAqua', 32, 58], ['towerCoral', 36, 82]]);
        skyline(put, 1, [['towerCoral', 34, 22], ['towerAqua', 32, 46], ['towerViolet', 39, 66], ['towerCream', 33, 86]]);
        put.one('birds', -9, 52);
      }
    },
    {
      name: 'promenade',
      length: 72,
      left: LAWN,
      right: LAWN,
      place(put) {
        for (const side of [-1, 1] as const) {
          avenue(put, side);
          put.row('shrub', side * 7.2, 4.5, { from: 4, wobble: 0.7 });
          put.field('treeTall', side, 11, 18, 7);
        }
        put.one('garden', -6.6, 21, 0.2);
        skyline(put, -1, [['towerViolet', 24, 14], ['towerCream', 26, 40], ['towerCoral', 24, 62]]);
        skyline(put, 1, [['towerAqua', 24, 10], ['towerCoral', 26, 34], ['towerCream', 24, 58]]);
      }
    },
    {
      name: 'elevated line',
      length: 66,
      left: [[3.4, 0.02, STONE], [3.95, 0.02, '#a9b8c8'], [5, 0.02, '#97a8bb'], [7, 0.02, '#97a8bb'], [8.6, 0.02, '#97a8bb'], [8.9, -7.5, '#3a5b7d'], [70, -7.5, '#3a5b7d'], [150, -7.5, '#46658a']],
      right: DEEP,
      place(put) {
        put.row('railing', 3.62, 3, { from: 1.5, to: 64.5 });
        put.row('girder', 3.6, 6, { from: 3, to: 63 });
        put.row('rails', -6.6, 6, { from: 3, to: 64 });
        put.row('railing', -8.5, 3, { from: 10, to: 56 });
        put.one('trainBlue', -6.6, 30);
        put.one('trainBlue', -6.6, 40.4);
        put.row('lamp', -4.5, 20, { from: 12, to: 60 });
        street(put, 1, [33]);
        skyline(put, -1, [['towerAqua', 20, 14], ['towerCream', 23, 36], ['towerViolet', 21, 56]]);
        skyline(put, 1, [['towerCream', 33, 12], ['towerCoral', 35, 34], ['towerAqua', 32, 56]]);
      }
    },
    {
      name: 'underpass',
      length: 58,
      left: PLAZA,
      right: PLAZA,
      place(put) {
        for (const along of [20, 29, 38]) put.one('flyover', 0, along);
        for (const side of [-1, 1] as const) {
          for (const along of [20, 29, 38]) put.one('wall', side * 8.6, along, side < 0 ? 0 : Math.PI);
          put.row('planter', side * 5.6, 40, { from: 8 });
          for (const along of [11, 47]) put.one('tree', side * 8, along);
        }
        skyline(put, -1, [['towerCoral', 20, 8], ['towerViolet', 27, 30], ['towerAqua', 20, 51]]);
        skyline(put, 1, [['towerCream', 21, 6], ['towerAqua', 28, 28], ['towerViolet', 20, 52]]);
      }
    },
    {
      name: 'roof garden',
      length: 74,
      left: DEEP,
      right: LAWN,
      place(put) {
        put.row('railing', -3.62, 3, { from: 1.5, to: 72.5 });
        put.row('girder', -3.6, 6, { from: 3, to: 71 });
        for (const along of [16, 44]) put.one('roofUnits', 10.5, along, -Math.PI / 2);
        put.row('planter', 5.4, 9, { from: 7, to: 66 });
        put.row('lamp', 4.4, 20, { from: 14, to: 66 });
        put.row('shrub', 7.6, 5, { from: 4, wobble: 0.8 });
        for (const along of [28, 34, 56]) put.one('treeTall', 10.4, along);
        street(put, -1, [37]);
        skyline(put, -1, [['towerCoral', 34, 12], ['towerCream', 36, 34], ['towerAqua', 32, 60]]);
        skyline(put, 1, [['towerViolet', 24, 24], ['towerCoral', 23, 50], ['towerAqua', 26, 68]]);
        put.one('birds', -12, 60, 1);
      }
    }
  ],
  horizon: () => {
    const sheet = new Sheet();
    ridge(sheet, { far: 216, height: 20, rough: 0.6, top: '#6a78b6', low: '#8f8fc4', seed: 4, kind: 'hills' });
    cityline(sheet, { far: 206, count: 30, low: 14, high: 58, wall: '#5a6aa6', haze: '#8f8fc4', rooms: ['#ffd9a8', '#ffe9c8', '#ffc88e'], seed: 21 });
    cityline(sheet, { far: 190, count: 26, low: 8, high: 34, wall: '#43578f', haze: '#8f8fc4', rooms: ['#ffd9a8', '#ffc88e', '#a9ecec'], seed: 9 });
    ridge(sheet, { far: 186, height: 6, rough: 0.5, top: '#6678b0', low: '#8f8fc4', seed: 3, kind: 'trees' });
    return sheet.build();
  }
};
