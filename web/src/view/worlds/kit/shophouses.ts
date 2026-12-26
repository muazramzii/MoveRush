import * as THREE from 'three';
import { ball, box, build, rod, slab, type Part } from '../../shapes';
import { word } from './letters';

export interface ShopColors {
  readonly wall: string;
  readonly trim: string;
  readonly shutter: string;
  readonly tiles: string;
  readonly accent: string;
}

export interface ShopPlan extends ShopColors {
  readonly crown: 'arch' | 'steps' | 'plain';
  /** One or two words on the board. The game has shops of its own. */
  readonly sign?: string;
  readonly floors?: 2 | 3;
}

export const SHOP = { width: 5.2, depth: 6.4, ground: 3.3, floor: 2.7 };
const FRONT = SHOP.depth / 2;

/** An upper window: two shutters with slats and a fanlight above. */
function window([x, y]: readonly [number, number], { trim, shutter }: ShopColors, isOpen: boolean): Part[] {
  const parts: Part[] = [
    { shape: slab(1.12, 1.72, 0.1), color: trim, at: [x, y, FRONT + 0.02] },
    { shape: slab(0.92, 1.5, 0.12), color: isOpen ? '#33424d' : shutter, at: [x, y, FRONT + 0.03] },
    { shape: rod(0.56, 0.56, 0.1, 20), color: trim, at: [x, y + 0.86, FRONT + 0.02], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 0.55] },
    { shape: rod(0.42, 0.42, 0.12, 18), color: '#ffe6ae', at: [x, y + 0.88, FRONT + 0.03], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 0.5] }
  ];
  for (const side of [-1, 1]) {
    const at = (across: number, z: number): readonly [number, number, number] => [x + side * across, y, FRONT + z];
    if (isOpen) parts.push({ shape: slab(0.44, 1.46, 0.05), color: shutter, at: at(0.7, 0.16), turn: [0, side * -0.4, 0] });
    else for (let i = 0; i < 6; i++) parts.push({ shape: slab(0.38, 0.05, 0.05), color: trim, at: [x + side * 0.23, y - 0.6 + i * 0.24, FRONT + 0.11] });
  }
  return parts;
}

/** The top of the front: a curve, steps or a straight edge. All are invented. */
function crownOf({ crown, trim, wall, accent }: ShopPlan, top: number): Part[] {
  const parts: Part[] = [{ shape: slab(SHOP.width + 0.1, 0.24, 0.6), color: trim, at: [0, top, FRONT - 0.1] }];
  if (crown === 'plain') return [...parts, { shape: slab(SHOP.width, 0.5, 0.24), color: wall, at: [0, top + 0.35, FRONT - 0.1] }, { shape: slab(SHOP.width + 0.1, 0.12, 0.36), color: accent, at: [0, top + 0.64, FRONT - 0.1] }];
  if (crown === 'steps') {
    for (const [i, share] of [1, 0.72, 0.42].entries()) {
      parts.push({ shape: slab(SHOP.width * share, 0.46, 0.24), color: wall, at: [0, top + 0.34 + i * 0.46, FRONT - 0.1] });
      parts.push({ shape: slab(SHOP.width * share + 0.1, 0.1, 0.34), color: trim, at: [0, top + 0.6 + i * 0.46, FRONT - 0.1] });
    }
    return [...parts, { shape: ball(0.2, 10), color: accent, at: [0, top + 1.78, FRONT - 0.1] }];
  }
  const curve = new THREE.Shape();
  curve.moveTo(-SHOP.width / 2, 0);
  curve.lineTo(-SHOP.width / 2, 0.3);
  curve.quadraticCurveTo(-SHOP.width * 0.3, 0.35, -SHOP.width * 0.24, 0.85);
  curve.quadraticCurveTo(0, 1.95, SHOP.width * 0.24, 0.85);
  curve.quadraticCurveTo(SHOP.width * 0.3, 0.35, SHOP.width / 2, 0.3);
  curve.lineTo(SHOP.width / 2, 0);
  const field = (scale: number, depth: number, color: string, y: number): Part => ({ shape: new THREE.ExtrudeGeometry(curve, { depth, bevelEnabled: false, curveSegments: 12 }), color, at: [0, y, FRONT - 0.22], scale: [scale, scale, 1] });
  return [...parts, field(1, 0.24, trim, top + 0.1), field(0.86, 0.3, wall, top + 0.12), { shape: rod(0.3, 0.3, 0.12, 18), color: accent, at: [0, top + 0.86, FRONT + 0.1], turn: [Math.PI / 2, 0, 0] }];
}

/** An old shop with a covered walk below and rooms above. It looks along z. */
export function shophouse(plan: ShopPlan): THREE.BufferGeometry {
  const { wall, trim, shutter, tiles, accent, sign, floors = 2 } = plan;
  const { width, depth, ground, floor } = SHOP;
  const top = ground + (floors - 1) * floor;
  const parts: Part[] = [
    // The rooms on the ground stand back behind the walk.
    { shape: slab(width - 0.1, ground, depth - 1.7), color: wall, at: [0, ground / 2, -0.85] },
    { shape: slab(width - 0.04, top - ground, depth), color: wall, at: [0, (ground + top) / 2, 0] },
    { shape: slab(width, 0.16, 1.9), color: '#c8b69a', at: [0, 0.08, FRONT - 0.8] },
    { shape: slab(width + 0.04, 0.26, depth + 0.16), color: trim, at: [0, ground, 0] }
  ];
  for (const side of [-1, 1]) {
    parts.push({ shape: slab(0.52, ground, 0.52), color: wall, top: trim, at: [side * (width / 2 - 0.27), ground / 2, FRONT - 0.27] });
    parts.push({ shape: slab(0.66, 0.34, 0.62), color: accent, at: [side * (width / 2 - 0.3), 0.32, FRONT - 0.27] });
    parts.push({ shape: slab(0.24, top - ground, 0.12), color: trim, at: [side * (width / 2 - 0.13), (ground + top) / 2, FRONT + 0.03] });
  }
  const back = FRONT - 1.7;
  parts.push({ shape: slab(1.3, 2.3, 0.1), color: shutter, at: [0, 1.25, back + 0.03] }, { shape: slab(0.1, 2.3, 0.14), color: trim, at: [0, 1.25, back + 0.04] });
  for (const side of [-1, 1]) {
    parts.push({ shape: slab(1.2, 1.2, 0.1), color: '#ffe2a4', top: '#fff3cf', at: [side * 1.5, 1.7, back + 0.03] });
    for (const x of [-0.3, 0, 0.3]) parts.push({ shape: slab(0.06, 1.2, 0.14), color: trim, at: [side * 1.5 + x, 1.7, back + 0.04] });
    parts.push({ shape: slab(1.3, 0.7, 0.12), color: accent, at: [side * 1.5, 0.6, back + 0.03] });
  }
  for (let story = 1; story < floors; story++) {
    const y = ground + (story - 0.5) * floor - 0.12;
    for (const [i, x] of [-1.55, 0, 1.55].entries()) parts.push(...window([x, y], plan, (i + story) % 3 === 0));
    if (story > 1) parts.push({ shape: slab(width + 0.02, 0.18, 0.3), color: trim, at: [0, ground + (story - 1) * floor, FRONT] });
  }
  // The last house of a row shows its side.
  for (const side of [-1, 1]) {
    for (const z of [-1.5, 0.9]) parts.push({ shape: slab(0.05, 1.5, 0.95), color: trim, at: [side * (width / 2 - 0.01), ground + 1.25, z] }, { shape: slab(0.07, 1.26, 0.74), color: shutter, at: [side * (width / 2 - 0.01), ground + 1.25, z] });
    parts.push({ shape: slab(0.06, 0.5, depth - 1.7), color: accent, at: [side * (width / 2 - 0.05), 0.25, -0.85] });
  }
  if (sign) parts.push({ shape: box(3.3, 0.62, 0.14, 0.04), color: accent, at: [0, ground + 0.02, FRONT + 0.1] }, ...word(sign, 0.36, '#fff6dd', [0, ground + 0.02, FRONT + 0.18]));
  parts.push(...crownOf(plan, top));
  // The roof falls to the front and to the back.
  const slope = 0.42;
  const long = depth / 2 / Math.cos(slope) + 0.1;
  for (const side of [-1, 1]) {
    parts.push({ shape: slab(width, 0.16, long), color: tiles, at: [0, top + 1.42 - (Math.sin(slope) * long) / 2, (side * depth) / 4 - 0.35], turn: [side * slope, 0, 0] });
    for (let i = 0; i < 7; i++) parts.push({ shape: slab(0.09, 0.09, long), color: '#8f4632', at: [(i - 3) * 0.78, top + 1.52 - (Math.sin(slope) * long) / 2, (side * depth) / 4 - 0.35], turn: [side * slope, 0, 0] });
  }
  return build(parts);
}

/** Pots with plants, as they stand in front of every door. */
export function flowerPots(pot: string, leaf: readonly [string, string], bloom: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const [x, z, size] of [[0, -0.7, 1], [0.1, 0, 0.8], [-0.05, 0.62, 1.1]] as const) {
    parts.push({ shape: rod(0.26 * size, 0.18 * size, 0.42 * size, 12), color: pot, at: [x, 0.21 * size, z] });
    parts.push({ shape: rod(0.29 * size, 0.29 * size, 0.08 * size, 12), color: '#f0d9b8', at: [x, 0.42 * size, z] });
    for (let i = 0; i < 4; i++) parts.push({ shape: ball(0.2 * size, 8), color: leaf[0], top: leaf[1], at: [x + Math.cos(i * 1.7) * 0.13 * size, (0.6 + (i % 2) * 0.2) * size, z + Math.sin(i * 1.7) * 0.13 * size] });
    for (let i = 0; i < 5; i++) parts.push({ shape: ball(0.055 * size, 6), color: bloom, at: [x + Math.cos(i * 1.3) * 0.26 * size, (0.72 + (i % 3) * 0.1) * size, z + Math.sin(i * 1.3) * 0.26 * size] });
  }
  return build(parts);
}

/** Paper lamps on a line across the street, higher than anybody jumps. */
export function lanterns(colors: readonly string[], half = 6): THREE.BufferGeometry {
  const high = 7.2;
  const sag = (x: number) => high - 1.1 * (1 - (x / half) ** 2);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-half, high, 0), new THREE.Vector3(0, high - 2.2, 0), new THREE.Vector3(half, high, 0));
  const parts: Part[] = [{ shape: new THREE.TubeGeometry(curve, 14, 0.02, 4), color: '#5a4a44' }];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * (half / 4);
    const y = sag(x) - 0.42;
    parts.push({ shape: ball(0.27, 12), color: colors[i % colors.length]!, at: [x, y, 0], scale: [1, 0.86, 1] });
    for (const side of [-1, 1]) parts.push({ shape: rod(0.11, 0.11, 0.07, 10), color: '#f7d774', at: [x, y + side * 0.24, 0] });
    parts.push({ shape: rod(0.012, 0.03, 0.2, 5), color: '#f7d774', at: [x, y - 0.37, 0] });
  }
  return build(parts);
}

/** A striped roof of cloth on two poles. */
export function awning(stripes: readonly [string, string]): THREE.BufferGeometry {
  const parts: Part[] = [-1, 1].map((side): Part => ({ shape: slab(0.08, 2.3, 0.08), color: '#8a6544', at: [side * 1.6, 1.15, 0.9] }));
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 0.36;
    parts.push({ shape: slab(0.36, 0.05, 2.1), color: stripes[i % 2]!, at: [x, 2.55, 0], turn: [0.28, 0, 0] }, { shape: slab(0.36, 0.22, 0.04), color: stripes[i % 2]!, at: [x, 2.16, 1.02] });
  }
  parts.push({ shape: slab(3, 0.75, 0.9), color: '#a67c52', at: [0, 0.38, 0.1] }, { shape: slab(3.1, 0.07, 1), color: '#f0d9b8', at: [0, 0.78, 0.1] });
  return build(parts);
}
