import * as THREE from 'three';
import { RULES } from '../sim/rules';
import { LANE_WIDTH, METRES } from './scale';
import { ball, box, build, rod, type Part } from './shapes';

/** Colours of the obstacles. Each kind also has a shape of its own, so nobody has to tell colours apart. */
export interface ObstacleColors {
  readonly frame: string;
  readonly body: string;
  readonly cover: string;
  readonly warning: string;
  readonly light: string;
}

const INK = '#14262a';
const BLOCK_DEPTH = 2 * RULES.blockHalfDepthMm * METRES;
const GATE_DEPTH = 2 * RULES.gateHalfDepthMm * METRES;
const WIDTH = LANE_WIDTH - 0.24;
/** Low enough to step over on screen, and high enough to see that it has to be jumped. */
export const HURDLE_HEIGHT = 0.62;
/** Underside of the gate. A ducking runner is lower, a standing one is not. */
export const GATE_CLEARANCE = 1.24;

/** Slanted stripes on a panel that faces the runner. */
function stripes(width: number, height: number, y: number, z: number, count: number, colors: readonly [string, string]): Part[] {
  const step = width / count;
  const slant = Math.min(step, height * 0.6);
  return Array.from({ length: count }, (_, i): Part => {
    const left = -width / 2 + i * step;
    const inside = (x: number) => Math.min(Math.max(x, -width / 2), width / 2);
    const outline = new THREE.Shape([
      new THREE.Vector2(inside(left), -height / 2),
      new THREE.Vector2(inside(left + step), -height / 2),
      new THREE.Vector2(inside(left + step + slant), height / 2),
      new THREE.Vector2(inside(left + slant), height / 2)
    ]);
    return { shape: new THREE.ShapeGeometry(outline), color: colors[i % 2]!, at: [0, y, z] };
  });
}

/** A thick arrow without a shaft, pointing up or down. */
function chevron(size: number, direction: 1 | -1, color: string, x: number, y: number, z: number): Part {
  const s = size / 2;
  const points = [
    [-s, -s * 0.55],
    [0, s * 0.45],
    [s, -s * 0.55],
    [s, 0],
    [0, s],
    [-s, 0]
  ].map(([px, py]) => new THREE.Vector2(px, py! * direction));
  if (direction < 0) points.reverse();
  const shape = new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: 0.03, bevelEnabled: false });
  return { shape, color, at: [x, y, z] };
}

/** A covered service cart. It fills its lane, so there is no way but around it. */
function cart(colors: ObstacleColors): THREE.BufferGeometry {
  const front = BLOCK_DEPTH / 2;
  const wheels = [-1, 1].flatMap(side =>
    [-0.32, 0.32].flatMap((along): Part[] => [
      { shape: rod(0.3, 0.3, 0.16, 18), color: INK, at: [side * (WIDTH / 2 - 0.1), 0.3, along * BLOCK_DEPTH], turn: [0, 0, Math.PI / 2] },
      { shape: rod(0.14, 0.14, 0.18, 12), color: colors.light, at: [side * (WIDTH / 2 - 0.09), 0.3, along * BLOCK_DEPTH], turn: [0, 0, Math.PI / 2] }
    ])
  );
  const load = [-1, 0, 1].map((place): Part => {
    const height = [0.62, 0.78, 0.55][place + 1]!;
    return { shape: box(WIDTH - 0.32, height, BLOCK_DEPTH / 3 - 0.16, 0.07), color: place === 0 ? colors.cover : colors.light, at: [0, 1.05 + height / 2, (place * BLOCK_DEPTH) / 3] };
  });
  return build([
    { shape: box(WIDTH, 0.72, BLOCK_DEPTH - 0.1, 0.1), color: colors.body, at: [0, 0.74, 0] },
    { shape: box(WIDTH + 0.06, 0.1, BLOCK_DEPTH - 0.04, 0.04), color: colors.frame, at: [0, 0.42, 0] },
    { shape: box(WIDTH + 0.06, 0.09, BLOCK_DEPTH - 0.04, 0.04), color: colors.frame, at: [0, 1.1, 0] },
    ...load,
    ...wheels,
    { shape: box(WIDTH, 1.45, 0.12, 0.06), color: colors.frame, at: [0, 1.05, front - 0.06] },
    ...stripes(WIDTH - 0.16, 0.5, 0.78, front + 0.012, 7, [colors.warning, '#fff7e6']),
    { shape: ball(0.09), color: '#fff3bd', at: [-WIDTH / 2 + 0.24, 1.48, front], scale: [1, 1, 0.5] },
    { shape: ball(0.09), color: '#fff3bd', at: [WIDTH / 2 - 0.24, 1.48, front], scale: [1, 1, 0.5] }
  ]);
}

/** Stacked crates on a flat trolley. */
function crates(colors: ObstacleColors): THREE.BufferGeometry {
  const front = BLOCK_DEPTH / 2;
  const parts: Part[] = [
    { shape: box(WIDTH, 0.16, BLOCK_DEPTH - 0.06, 0.05), color: colors.frame, at: [0, 0.3, 0] },
    { shape: box(WIDTH, 0.34, 0.1, 0.04), color: colors.warning, at: [0, 0.32, front - 0.05] }
  ];
  for (const side of [-1, 1]) {
    for (const along of [-0.36, 0.36]) {
      parts.push({ shape: rod(0.18, 0.18, 0.12, 14), color: INK, at: [side * (WIDTH / 2 - 0.16), 0.18, along * BLOCK_DEPTH], turn: [0, 0, Math.PI / 2] });
    }
  }
  const crate = (x: number, y: number, z: number, width: number, height: number, depth: number, color: string) => {
    parts.push({ shape: box(width, height, depth, 0.04), color, at: [x, y + height / 2, z] });
    for (const level of [0.2, 0.5, 0.8]) {
      parts.push({ shape: box(width + 0.025, height * 0.14, depth + 0.025, 0.02), color: colors.light, at: [x, y + height * level, z] });
    }
  };
  const depth = BLOCK_DEPTH / 3 - 0.08;
  for (let i = 0; i < 3; i++) {
    const z = front - 0.14 - depth / 2 - i * (depth + 0.06);
    crate(-WIDTH / 4, 0.38, z, WIDTH / 2 - 0.05, 0.72, depth, colors.body);
    crate(WIDTH / 4, 0.38, z, WIDTH / 2 - 0.05, 0.72, depth, colors.cover);
    crate(i % 2 === 0 ? 0.12 : -0.14, 1.12, z, WIDTH * 0.62, 0.6, depth * 0.9, i % 2 === 0 ? colors.cover : colors.body);
  }
  return build(parts);
}

/** Two rails with planks between them, and arrows that point up. */
function hurdle(colors: ObstacleColors): THREE.BufferGeometry {
  const front = GATE_DEPTH / 2;
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (const along of [-1, 1]) {
      parts.push({ shape: box(0.13, HURDLE_HEIGHT + 0.08, 0.13, 0.04), color: colors.frame, at: [side * (WIDTH / 2 - 0.06), (HURDLE_HEIGHT + 0.08) / 2, along * (front - 0.07)] });
    }
  }
  for (let i = 0; i < 4; i++) {
    parts.push({ shape: box(WIDTH - 0.1, 0.06, GATE_DEPTH / 4 - 0.03, 0.02), color: i % 2 === 0 ? colors.light : colors.cover, at: [0, HURDLE_HEIGHT - 0.03, -front + (i + 0.5) * (GATE_DEPTH / 4)] });
  }
  parts.push({ shape: box(WIDTH - 0.1, 0.36, 0.07, 0.03), color: colors.warning, at: [0, HURDLE_HEIGHT - 0.24, front - 0.04] });
  parts.push({ shape: box(WIDTH - 0.1, 0.08, 0.07, 0.03), color: colors.frame, at: [0, 0.1, front - 0.04] });
  for (const x of [-0.55, 0, 0.55]) parts.push(chevron(0.27, 1, '#fff7e6', x, HURDLE_HEIGHT - 0.25, front));
  return build(parts);
}

/** A beam at the height of the head between two posts, and arrows that point down. */
function gate(colors: ObstacleColors): THREE.BufferGeometry {
  const front = GATE_DEPTH / 2;
  const top = 2.42;
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (const along of [-1, 1]) {
      parts.push({ shape: box(0.13, top, 0.13, 0.04), color: colors.frame, at: [side * (LANE_WIDTH / 2 - 0.08), top / 2, along * (front - 0.07)] });
    }
    parts.push({ shape: box(0.2, 0.12, GATE_DEPTH + 0.08, 0.04), color: INK, at: [side * (LANE_WIDTH / 2 - 0.08), 0.06, 0] });
  }
  const height = top - GATE_CLEARANCE - 0.12;
  const middle = GATE_CLEARANCE + height / 2;
  parts.push({ shape: box(LANE_WIDTH - 0.1, height, GATE_DEPTH - 0.12, 0.08), color: colors.body, at: [0, middle, 0] });
  parts.push({ shape: box(LANE_WIDTH + 0.12, 0.14, GATE_DEPTH + 0.14, 0.05), color: colors.cover, at: [0, top, 0] });
  parts.push({ shape: box(LANE_WIDTH - 0.1, 0.12, GATE_DEPTH - 0.04, 0.03), color: colors.warning, at: [0, GATE_CLEARANCE + 0.06, 0] });
  for (const x of [-0.62, 0, 0.62]) parts.push(chevron(0.5, -1, '#ffe9a6', x, middle + 0.06, front - 0.05));
  return build(parts);
}

/** The shapes for one world, in the order that the course picks them. */
export interface ObstacleKit {
  readonly blocks: readonly THREE.BufferGeometry[];
  readonly low: THREE.BufferGeometry;
  readonly high: THREE.BufferGeometry;
}

export const obstacleKit = (colors: ObstacleColors): ObstacleKit => ({
  blocks: [cart(colors), crates(colors)],
  low: hurdle(colors),
  high: gate(colors)
});

/** A thick gold disc with a rim and three grains of rice on each side. */
export function coinShape(): THREE.BufferGeometry {
  const RADIUS = 0.33;
  const outline = [
    [0.0001, 0.045],
    [RADIUS * 0.7, 0.045],
    [RADIUS * 0.75, 0.075],
    [RADIUS * 0.93, 0.075],
    [RADIUS, 0.045],
    [RADIUS, -0.045],
    [RADIUS * 0.93, -0.075],
    [RADIUS * 0.75, -0.075],
    [RADIUS * 0.7, -0.045],
    [0.0001, -0.045]
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const flat: [number, number, number] = [Math.PI / 2, 0, 0];
  const grains = [-1, 1].flatMap(side =>
    [-1, 0, 1].map((place): Part => ({
      shape: ball(0.075, 10),
      color: '#fff1b0',
      at: [place * 0.085, place === 0 ? 0.045 : -0.02, side * 0.05],
      turn: [0, 0, place * -0.55],
      scale: [0.55, 1.5, 0.3]
    }))
  );
  return build([{ shape: new THREE.LatheGeometry([...outline].reverse(), 28), color: '#f7c943', turn: flat }, ...grains]);
}
