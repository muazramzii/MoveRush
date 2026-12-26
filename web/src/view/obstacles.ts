import * as THREE from 'three';
import { BLOCKS, type BlockKind } from './obstacle-blocks';
import { chevron, GATE_DEPTH, INK, WIDTH, type ObstacleColors } from './obstacle-parts';
import { LANE_WIDTH } from './scale';
import { ball, box, build, type Part } from './shapes';

export type { BlockKind, ObstacleColors };

/** Low enough to step over on screen, and high enough to see that it has to be jumped. */
export const HURDLE_HEIGHT = 0.62;
/** Underside of the gate. A ducking runner is lower, a standing one is not. */
export const GATE_CLEARANCE = 1.24;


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

export const obstacleKit = (colors: ObstacleColors, blocks: readonly BlockKind[]): ObstacleKit => ({
  blocks: blocks.map(kind => BLOCKS[kind](colors)),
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
