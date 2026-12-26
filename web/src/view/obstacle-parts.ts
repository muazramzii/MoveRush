import * as THREE from 'three';
import { RULES } from '../sim/rules';
import { LANE_WIDTH, METRES } from './scale';
import type { Part } from './shapes';

/** Colours of the obstacles. Each kind also has a shape of its own, so nobody has to tell colours apart. */
export interface ObstacleColors {
  readonly frame: string;
  readonly body: string;
  readonly cover: string;
  readonly warning: string;
  readonly light: string;
}

export const INK = '#14262a';
export const BLOCK_DEPTH = 2 * RULES.blockHalfDepthMm * METRES;
export const GATE_DEPTH = 2 * RULES.gateHalfDepthMm * METRES;
export const WIDTH = LANE_WIDTH - 0.24;

/** Slanted stripes on a panel that faces the runner. */
export function stripes(width: number, height: number, y: number, z: number, count: number, colors: readonly [string, string]): Part[] {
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
export function chevron(size: number, direction: 1 | -1, color: string, x: number, y: number, z: number): Part {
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
