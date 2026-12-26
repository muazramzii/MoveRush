import * as THREE from 'three';
import { randomFrom } from '../../random';
import { ball, box, build, rod, slab, type Part } from '../../shapes';
import type { Leaves } from './plants';
import { Sheet, type Point } from './sheet';

/** A giant of the forest: roots like walls, a bare trunk and a wide roof of leaves. */
export function giant(seed: number, leaves: Leaves, height = 13): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const parts: Part[] = [{ shape: rod(0.3, 0.52, height, 10), color: '#7d6a55', top: '#b3a084', at: [0, height / 2, 0] }];
  const root = new THREE.Shape(([[0, 0], [1.7, 0], [0.55, 0.9], [0.2, 2.6], [0, 2.6]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 0; i < 5; i++) parts.push({ shape: new THREE.ExtrudeGeometry(root, { depth: 0.14, bevelEnabled: false }).translate(0.2, 0, -0.07), color: '#6f5d49', top: '#a3907a', at: [0, 0, 0], turn: [0, i * 1.257 + next() * 0.4, 0] });
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4 + next();
    const isTop = i > 6;
    const out = isTop ? 0.6 : 1.7 + next() * 1.3;
    const size = isTop ? 1.9 : 1.35 + next() * 0.6;
    const y = height + (isTop ? 1.1 : -0.7 + next() * 0.9);
    parts.push({ shape: ball(size, 8), color: leaves.stem, top: isTop ? leaves.tip : leaves.middle, at: [Math.cos(angle) * out, y, Math.sin(angle) * out], scale: [1.25, 0.6, 1.25] });
    if (!isTop) parts.push({ shape: rod(0.07, 0.13, out * 1.35, 5), color: '#8d7a62', at: [(Math.cos(angle) * out) / 2, height - 1, (Math.sin(angle) * out) / 2], turn: [Math.sin(angle) * 0.95, 0, -Math.cos(angle) * 0.95] });
    if (i % 3 === 0) parts.push({ shape: rod(0.025, 0.02, 4 + next() * 3, 4), color: '#4f7a4a', at: [Math.cos(angle) * out, height - 3.4, Math.sin(angle) * out] });
  }
  return build(parts);
}

/** Bent feathers that grow from one point of the ground. */
export function fern(seed: number, leaves: Leaves, size = 1): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const sheet = new Sheet();
  const fronds = 10;
  for (let i = 0; i < fronds; i++) {
    const angle = (i / fronds) * Math.PI * 2 + next() * 0.4;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const long = (0.85 + next() * 0.35) * size;
    const rise = (0.75 + next() * 0.45) * size;
    const at = (share: number, side = 0, down = 0): Point => [cos * long * share - sin * side, rise * share * 1.7 - 1.35 * size * share * share - down, sin * long * share + cos * side];
    for (let k = 0; k < 7; k++) {
      const [from, to] = [k / 7, (k + 0.92) / 7];
      const reach = 0.24 * size * Math.sin(Math.PI * Math.min(0.95, 0.14 + from * 0.84));
      for (const side of [-1, 1]) {
        const lean: Point = [-sin * side * 0.35 - cos * 0.1, 0.92, cos * side * 0.35 - sin * 0.1];
        sheet.triangle([at(from), at(to), at(to + 0.06, side * reach, reach * 0.25)], [leaves.stem, leaves.middle, leaves.tip], lean);
      }
    }
  }
  return sheet.build();
}

/** Ropes and a net between posts, three metres long, for a bridge among the trees. */
export function ropes(post: string, rope: string): THREE.BufferGeometry {
  const parts: Part[] = [{ shape: rod(0.09, 0.11, 1.5, 8), color: post, at: [0, 0.6, -1.5] }];
  const line = (from: readonly [number, number], to: readonly [number, number], thick: number) => {
    const [dz, dy] = [to[0] - from[0], to[1] - from[1]];
    parts.push({ shape: rod(thick, thick, Math.hypot(dz, dy), 5), color: rope, at: [0, (from[1] + to[1]) / 2, (from[0] + to[0]) / 2], turn: [Math.atan2(dz, dy), 0, 0] });
  };
  for (const y of [1.14, 0.62, 0.14]) {
    line([-1.5, y], [0, y - 0.07], 0.035);
    line([0, y - 0.07], [1.5, y], 0.035);
  }
  for (let i = 0; i < 6; i++) {
    const z = -1.5 + i * 0.5;
    line([z, 0.12], [z + 0.5, 1.08], 0.018);
    line([z + 0.5, 0.12], [z, 1.08], 0.018);
  }
  return build(parts);
}

/** A gate of round timber, higher than anybody jumps. */
export function timberGate(post: string, roof: string, band: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-0.5, 0.5]) parts.push({ shape: rod(0.22, 0.28, 6.4, 10), color: post, at: [side * 4.6, 3.2, z] });
    for (const y of [1.2, 3.2, 5.2]) parts.push({ shape: box(0.7, 0.18, 1.7, 0.05), color: band, at: [side * 4.6, y, 0] });
    parts.push({ shape: rod(0.13, 0.13, 2, 8), color: post, at: [side * 3.9, 5.2, 0], turn: [0, 0, side * 0.8] });
  }
  parts.push({ shape: rod(0.2, 0.2, 11, 10), color: post, at: [0, 5.9, -0.5], turn: [0, 0, Math.PI / 2] }, { shape: rod(0.2, 0.2, 11, 10), color: post, at: [0, 5.9, 0.5], turn: [0, 0, Math.PI / 2] });
  for (const side of [-1, 1]) parts.push({ shape: slab(11.6, 0.16, 1.9), color: roof, at: [0, 6.75, side * 0.72], turn: [side * 0.62, 0, 0] });
  parts.push({ shape: slab(11.9, 0.2, 0.26), color: band, at: [0, 7.3, 0] });
  // Plain diamonds, which belong to nobody.
  for (let i = 0; i < 9; i++) parts.push({ shape: slab(0.42, 0.42, 0.1), color: i % 2 === 0 ? band : '#fff3d6', at: [(i - 4) * 0.8, 5.9, 0.72], turn: [0, 0, Math.PI / 4] });
  return build(parts);
}

/** A long house on stilts with one roof for many families and an open gallery. */
export function longhouse(colors: { wall: string; post: string; roof: string; ridge: string; panel: readonly [string, string] }): THREE.BufferGeometry {
  const [long, deep, stilt, wall] = [18, 5, 1.7, 2.1];
  const parts: Part[] = [
    { shape: slab(long, 0.2, deep + 2.2), color: '#a67c52', at: [0, stilt, 1] },
    { shape: slab(long - 0.2, wall, deep - 1), color: colors.wall, at: [0, stilt + wall / 2, -0.5] }
  ];
  for (let i = 0; i <= 9; i++) {
    const x = -long / 2 + 0.3 + i * ((long - 0.6) / 9);
    for (const z of [-2.2, 0.4, 3]) parts.push({ shape: rod(0.12, 0.14, stilt, 7), color: colors.post, at: [x, stilt / 2, z] });
    parts.push({ shape: slab(0.16, wall + 0.1, 0.16), color: colors.post, at: [x, stilt + wall / 2, 3] });
    if (i === 9) continue;
    const middle = x + (long - 0.6) / 18;
    parts.push({ shape: slab(i % 3 === 1 ? 0.9 : 0.8, i % 3 === 1 ? 1.7 : 0.8, 0.1), color: i % 3 === 1 ? colors.panel[0] : '#33424d', at: [middle, stilt + (i % 3 === 1 ? 0.95 : 1.25), 1.52] });
    parts.push({ shape: slab(1.5, 0.08, 0.06), color: colors.post, at: [middle, stilt + 0.8, 3.02] });
    for (let k = 0; k < 4; k++) parts.push({ shape: slab(0.32, 0.32, 0.05), color: colors.panel[k % 2]!, at: [middle - 0.66 + k * 0.44, stilt + 0.42, 3.02], turn: [0, 0, Math.PI / 4] });
  }
  const [slope, half] = [0.62, (deep + 3) / 2];
  const reach = half / Math.cos(slope);
  const top = stilt + wall + Math.tan(slope) * half - 0.35;
  for (const side of [-1, 1]) {
    parts.push({ shape: slab(long + 1.2, 0.18, reach), color: colors.roof, at: [0, top - (Math.sin(slope) * reach) / 2, 0.6 + (side * half) / 2], turn: [side * slope, 0, 0] });
    for (const share of [0.3, 0.6, 0.9]) parts.push({ shape: slab(long + 1.24, 0.06, 0.1), color: colors.ridge, at: [0, top - Math.sin(slope) * reach * share + 0.11, 0.6 + side * half * share], turn: [side * slope, 0, 0] });
  }
  parts.push({ shape: slab(long + 1.5, 0.22, 0.34), color: colors.ridge, at: [0, top + 0.04, 0.6] });
  const end = new THREE.Shape([new THREE.Vector2(-half * 0.86, 0), new THREE.Vector2(half * 0.86, 0), new THREE.Vector2(0, Math.tan(slope) * half * 0.86)]);
  for (const side of [-1, 1]) parts.push({ shape: new THREE.ExtrudeGeometry(end, { depth: 0.14, bevelEnabled: false }).rotateY(Math.PI / 2), color: colors.wall, at: [side * (long / 2 - 0.1) - 0.07, stilt + wall - 0.1, 0.6] });
  for (let i = 0; i < 6; i++) parts.push({ shape: slab(1.5, 0.13, 0.34), color: '#c8a97c', at: [-4, stilt - 0.2 - i * 0.28, 3.4 + i * 0.3] });
  return build(parts);
}

/** A huge red flower close to the ground, as only these forests have it. */
export function greatFlower(petal: string, spots: string): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: new THREE.TorusGeometry(0.36, 0.13, 8, 18), color: petal, at: [0, 0.32, 0], turn: [Math.PI / 2, 0, 0] },
    { shape: ball(0.3, 10), color: '#7a2f2a', at: [0, 0.2, 0], scale: [1, 0.5, 1] }
  ];
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    parts.push({ shape: ball(0.42, 10), color: petal, at: [Math.cos(angle) * 0.68, 0.2, Math.sin(angle) * 0.68], scale: [1, 0.28, 1] });
    for (let k = 0; k < 4; k++) parts.push({ shape: ball(0.06, 6), color: spots, at: [Math.cos(angle + (k - 1.5) * 0.17) * (0.62 + (k % 2) * 0.22), 0.31, Math.sin(angle + (k - 1.5) * 0.17) * (0.62 + (k % 2) * 0.22)], scale: [1, 0.5, 1] });
  }
  return build(parts);
}

/** A tree with fruit for the orchard. */
export function fruitTree(leaves: Leaves, fruit: string): THREE.BufferGeometry {
  const parts: Part[] = [{ shape: rod(0.12, 0.2, 1.7, 8), color: '#7a5b3e', top: '#a08060', at: [0, 0.85, 0] }];
  for (const [x, y, z, size] of [[0, 2.75, 0, 1.15], [0.75, 2.2, 0.3, 0.85], [-0.7, 2.25, -0.2, 0.85], [0.1, 2.1, -0.75, 0.8], [-0.1, 2.15, 0.8, 0.8]] as const) parts.push({ shape: ball(size, 10), color: leaves.stem, top: leaves.tip, at: [x, y, z] });
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.4;
    parts.push({ shape: ball(0.13, 7), color: fruit, at: [Math.cos(angle) * 1.32, 1.75 + (i % 5) * 0.28, Math.sin(angle) * 1.32] });
  }
  return build(parts);
}

/** A tower of poles with a roof, to look over the trees. */
export function lookout(post: string, roof: string, ridge: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push({ shape: rod(0.12, 0.16, 7.6, 8), color: post, at: [x * 1.3, 3.8, z * 1.3], turn: [z * -0.05, 0, x * 0.05] });
  for (const y of [1.8, 3.6]) for (const side of [-1, 1]) parts.push({ shape: slab(3, 0.12, 0.12), color: post, at: [0, y, side * 1.4], turn: [0, 0, 0.55] }, { shape: slab(0.12, 0.12, 3), color: post, at: [side * 1.4, y, 0], turn: [0.55, 0, 0] });
  parts.push({ shape: slab(3.4, 0.16, 3.4), color: '#b58e61', at: [0, 5.2, 0] });
  for (const side of [-1, 1]) parts.push({ shape: slab(3.4, 0.7, 0.08), color: '#c9a26f', at: [0, 5.75, side * 1.64] }, { shape: slab(0.08, 0.7, 3.4), color: '#c9a26f', at: [side * 1.64, 5.75, 0] });
  parts.push({ shape: new THREE.ConeGeometry(3, 1.5, 4).rotateY(Math.PI / 4), color: roof, at: [0, 8.2, 0] }, { shape: rod(0.04, 0.14, 0.5, 6), color: ridge, at: [0, 9.1, 0] });
  return build(parts);
}
