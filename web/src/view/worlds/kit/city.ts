import * as THREE from 'three';
import { randomFrom } from '../../random';
import { ball, box, build, rod, slab, type Part } from '../../shapes';
import { word } from './letters';
import { Sheet } from './sheet';

export interface TowerPlan {
  readonly seed: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly body: string;
  readonly glass: string;
  readonly crown: 'garden' | 'steps' | 'spire';
}

const FLOOR = 1.7;
const BAY = 1.25;
/** Most rooms are warm and a few are cool. */
const ROOMS = ['#ffd79a', '#ffc57f', '#fff1d2', '#ffd79a', '#a9ecec'];

/** An invented high building: floors of glass between bright bands. */
export function tower({ width, depth, height, body, glass, crown }: TowerPlan): THREE.BufferGeometry {
  const parts: Part[] = [{ shape: slab(width - 0.24, height, depth - 0.24), color: glass, top: '#7f9fc4', at: [0, height / 2, 0] }];
  for (let y = 0; y <= height; y += FLOOR) parts.push({ shape: slab(width, 0.34, depth), color: body, at: [0, y, 0] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push({ shape: slab(0.5, height, 0.5), color: body, at: [x * (width / 2 - 0.18), height / 2, z * (depth / 2 - 0.18)] });
  if (crown === 'garden') {
    parts.push({ shape: slab(width + 0.3, 0.5, depth + 0.3), color: body, at: [0, height + 0.2, 0] });
    for (let i = 0; i < 7; i++) parts.push({ shape: ball(0.9, 8), color: '#2f6b57', top: '#79b478', at: [(i / 6 - 0.5) * (width - 1.4), height + 0.85, ((i % 2) - 0.5) * (depth - 2)] });
  } else if (crown === 'steps') {
    for (const [i, share] of [0.74, 0.48, 0.24].entries()) parts.push({ shape: slab(width * share, 1.8, depth * share), color: body, top: '#ffffff', at: [0, height + 0.9 + i * 1.8, 0] });
  } else {
    parts.push({ shape: new THREE.ConeGeometry(width * 0.62, 4.2, 4).rotateY(Math.PI / 4), color: glass, top: body, at: [0, height + 2.1, 0] });
    parts.push({ shape: rod(0.05, 0.16, 5, 6), color: body, at: [0, height + 6, 0] });
  }
  return build(parts);
}

/** The rooms of a tower in which somebody is still awake. */
export function towerLights({ seed, width, depth, height, crown }: TowerPlan): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const sheet = new Sheet();
  const walls = [
    { wide: width, out: depth / 2 - 0.1, turn: 0 },
    { wide: depth, out: width / 2 - 0.1, turn: Math.PI / 2 },
    { wide: width, out: depth / 2 - 0.1, turn: Math.PI },
    { wide: depth, out: width / 2 - 0.1, turn: -Math.PI / 2 }
  ];
  for (const { wide, out, turn } of walls) {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const at = (across: number, y: number) => [across * cos + out * sin, y, -across * sin + out * cos] as const;
    const bays = Math.floor((wide - 0.9) / BAY);
    for (let y = FLOOR; y + FLOOR <= height; y += FLOOR) {
      // Whole floors stay dark, as in real offices.
      const share = next() < 0.25 ? 0.12 : 0.55;
      for (let bay = 0; bay < bays; bay++) {
        const color = ROOMS[Math.floor(next() * ROOMS.length)]!;
        if (next() > share) continue;
        const left = (bay - bays / 2) * BAY + 0.1;
        sheet.quad([at(left, y + 0.3), at(left + BAY - 0.2, y + 0.3), at(left + BAY - 0.2, y + FLOOR - 0.3), at(left, y + FLOOR - 0.3)], color, color);
      }
    }
  }
  if (crown === 'spire') sheet.quad([[-0.2, height + 8.3, 0], [0.2, height + 8.3, 0], [0.2, height + 8.7, 0], [-0.2, height + 8.7, 0]], '#ff8a78', '#ff8a78');
  return sheet.build();
}

/** A road far below, forty metres long. Its lights move by themselves. */
export const road = (): THREE.BufferGeometry =>
  build([
    { shape: slab(9, 0.1, 40), color: '#2b4560', at: [0, 0.1, 0] },
    ...[-1, 1].map((side): Part => ({ shape: slab(0.3, 0.3, 40), color: '#8fa9c0', at: [side * 4.5, 0.2, 0] })),
    ...Array.from({ length: 8 }, (_, i): Part => ({ shape: slab(0.14, 0.04, 2.2), color: '#dfeaf0', at: [0, 0.18, -17.5 + i * 5] }))
  ]);

/** The lamp posts along such a road. */
export const roadPosts = (): THREE.BufferGeometry =>
  build([-15, -5, 5, 15].flatMap((z): Part[] => [
    { shape: rod(0.08, 0.12, 4, 6), color: '#c9d4de', at: [-4.5, 2, z] },
    { shape: slab(1.6, 0.1, 0.2), color: '#c9d4de', at: [-3.8, 4, z] }
  ]));

/** Metres between two cars, after which the pattern of the traffic repeats. */
export const TRAFFIC = 10;

/** Lights of cars on one side of the road. */
export function headlights(color: string, side: -1 | 1): THREE.BufferGeometry {
  const sheet = new Sheet();
  for (let i = 0; i < 4; i++) {
    for (const lane of [1.4, 2.6]) {
      const x = side > 0 ? lane : -lane - 0.55;
      const z = -20 + i * TRAFFIC;
      sheet.quad([[x, 0.5, z], [x + 0.55, 0.5, z], [x + 0.55, 0.52, z + 1.5], [x, 0.52, z + 1.5]], color, color);
    }
  }
  return sheet.build();
}

/** A name in lights on two posts. */
export const cityBoard = (wide: number): THREE.BufferGeometry =>
  build([
    ...[-1, 1].map((side): Part => ({ shape: box(0.16, 2.7, 0.16, 0.04), color: '#dce8ea', at: [side * (wide / 2 - 0.3), 1.35, 0] })),
    { shape: box(wide, 0.95, 0.2, 0.08), color: '#17324d', at: [0, 2.55, 0] },
    { shape: box(wide, 0.1, 0.24, 0.03), color: '#49d5db', at: [0, 2.05, 0] }
  ]);

export const cityName = (text: string): THREE.BufferGeometry => build(word(text, 0.5, '#fff3d6', [0, 2.6, 0.1]));

/** A slim lamp with two arms. */
export const cityLamp = (post = '#dce8ea'): THREE.BufferGeometry =>
  build([
    { shape: rod(0.05, 0.08, 4.4, 8), color: post, at: [0, 2.2, 0] },
    { shape: rod(0.14, 0.18, 0.4, 8), color: post, at: [0, 0.2, 0] },
    { shape: box(1.5, 0.08, 0.2, 0.03), color: post, at: [0, 4.4, 0] }
  ]);
export const cityLampLight = (color = '#fff0cd'): THREE.BufferGeometry =>
  build([-1, 1].map((side): Part => ({ shape: box(0.56, 0.06, 0.18, 0.02), color, at: [side * 0.44, 4.33, 0] })));

/** A bench between two boxes of plants. */
export function planter(leaf: readonly [string, string], stone: string, bloom: string): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: box(1, 0.55, 2.6, 0.08), color: stone, at: [0, 0.28, 0] },
    { shape: slab(0.8, 0.06, 2.4), color: '#3f3a34', at: [0, 0.55, 0] },
    { shape: box(0.7, 0.1, 1.7, 0.03), color: '#b98d5b', at: [0, 0.48, 2.2] },
    ...[1.6, 2.8].map((z): Part => ({ shape: slab(0.5, 0.42, 0.1), color: stone, at: [0, 0.21, z] }))
  ];
  for (let i = 0; i < 6; i++) parts.push({ shape: ball(0.34 + (i % 3) * 0.06, 9), color: leaf[0], top: leaf[1], at: [((i % 2) - 0.5) * 0.3, 0.82 + (i % 3) * 0.08, -0.95 + i * 0.38] });
  for (let i = 0; i < 9; i++) parts.push({ shape: ball(0.06, 6), color: bloom, at: [Math.sin(i * 2.3) * 0.4, 1.0 + (i % 3) * 0.12, -1 + i * 0.25] });
  return build(parts);
}

/** Machines and a tank, as they stand on every roof. */
export const roofUnits = (): THREE.BufferGeometry =>
  build([
    { shape: box(2.4, 1.3, 1.6, 0.06), color: '#a9bccb', top: '#d6e2ea', at: [0, 0.75, 0] },
    ...[-0.6, 0.6].flatMap((x): Part[] => [
      { shape: rod(0.44, 0.44, 0.1, 16), color: '#3f566d', at: [x, 1.44, 0] },
      { shape: slab(0.8, 0.04, 0.1), color: '#dce8ea', at: [x, 1.5, 0], turn: [0, 0.6, 0] }
    ]),
    ...[-0.45, -0.15, 0.15, 0.45].map((y): Part => ({ shape: slab(2.2, 0.08, 0.05), color: '#6d86a0', at: [0, 0.75 + y, 0.81] })),
    { shape: rod(0.8, 0.8, 1.7, 16), color: '#ff9862', top: '#ffc08f', at: [2.6, 1.35, 0.2] },
    { shape: new THREE.ConeGeometry(0.9, 0.45, 16), color: '#eaf5f4', at: [2.6, 2.42, 0.2] },
    ...[-0.5, 0.5].map((x): Part => ({ shape: slab(0.12, 0.6, 1), color: '#3f566d', at: [2.6 + x, 0.3, 0.2] }))
  ]);
