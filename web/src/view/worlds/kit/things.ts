import * as THREE from 'three';
import { ball, box, build, limb, rod, slab, type Part } from '../../shapes';

const WOOD = '#8a6544';
const PALE = '#b58e61';

/** Posts and rails along the way. One piece is three metres long. */
export function fence(color: string, rail = color): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const z of [-1, 0.5]) parts.push({ shape: slab(0.12, 1.02, 0.12), color, at: [0, 0.51, z] }, { shape: slab(0.16, 0.06, 0.16), color: rail, at: [0, 1.04, z] });
  for (const y of [0.42, 0.78]) parts.push({ shape: slab(0.05, 0.1, 3), color: rail, at: [0.02, y, 0] });
  return build(parts);
}

/** A closed rail with panels for bridges, so that nobody seems to run beside a drop. */
export function railing(color: string, panel: string): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: box(0.14, 0.1, 3.02, 0.03), color, at: [0, 1.0, 0] },
    { shape: slab(0.1, 0.1, 3), color, at: [0, 0.2, 0] }
  ];
  parts.push({ shape: box(0.2, 1.15, 0.2, 0.04), color, at: [0, 0.57, -1.5] });
  for (let i = 0; i < 6; i++) parts.push({ shape: slab(0.05, 0.72, 0.3), color: panel, at: [0, 0.6, -1.2 + i * 0.5] });
  return build(parts);
}

export function basket(color = '#c99a5b', fill = '#e9b84e'): THREE.BufferGeometry {
  return build([
    { shape: rod(0.36, 0.25, 0.42, 14), color: '#9c7040', top: color, at: [0, 0.21, 0] },
    { shape: new THREE.TorusGeometry(0.36, 0.035, 6, 18), color: '#7e5a35', at: [0, 0.42, 0], turn: [Math.PI / 2, 0, 0] },
    { shape: new THREE.TorusGeometry(0.32, 0.02, 5, 18), color: '#7e5a35', at: [0, 0.24, 0], turn: [Math.PI / 2, 0, 0] },
    { shape: ball(0.32, 12), color: fill, at: [0, 0.42, 0], scale: [1, 0.45, 1] }
  ]);
}

export function crate(color = PALE, fruit?: string): THREE.BufferGeometry {
  const parts: Part[] = [{ shape: slab(0.72, 0.42, 0.5), color: '#6f4f35', at: [0, 0.23, 0] }];
  for (const y of [0.09, 0.25, 0.41]) parts.push({ shape: slab(0.78, 0.11, 0.56), color, at: [0, y, 0] });
  if (fruit) for (let i = 0; i < 8; i++) parts.push({ shape: ball(0.105, 8), color: fruit, at: [-0.25 + (i % 4) * 0.165, 0.5, -0.1 + Math.floor(i / 4) * 0.2] });
  return build(parts);
}

const ARMS = [
  [6.8, 1.9],
  [6.15, 1.4]
] as const;

export function utilityPole(): THREE.BufferGeometry {
  const parts: Part[] = [{ shape: rod(0.09, 0.15, 7.2, 8), color: '#6d6156', top: '#93877a', at: [0, 3.6, 0] }];
  for (const [y, wide] of ARMS) {
    parts.push({ shape: slab(wide, 0.11, 0.11), color: '#7d6a58', at: [0, y, 0] });
    for (const side of [-1, 1]) parts.push({ shape: rod(0.05, 0.07, 0.2, 7), color: '#e8efe9', at: [side * (wide / 2 - 0.1), y + 0.15, 0] });
  }
  return build(parts);
}

/** From one pole to the next. Without a shadow, because lines on the track would look like something to jump over. */
export function cables(span: number): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const [y, wide] of ARMS) {
    for (const side of [-1, 1]) {
      const x = side * (wide / 2 - 0.1);
      const cable = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y + 0.24, 0), new THREE.Vector3(x, y - 0.75, -span / 2), new THREE.Vector3(x, y + 0.24, -span));
      parts.push({ shape: new THREE.TubeGeometry(cable, 8, 0.018, 3), color: '#39454a' });
    }
  }
  return build(parts);
}

/** Clothes on a line in the wind. */
export function clothesline(cloths: readonly string[]): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const z of [-1.7, 1.7]) parts.push({ shape: rod(0.04, 0.055, 2, 6), color: WOOD, at: [0, 1, z] });
  parts.push({ shape: rod(0.012, 0.012, 3.4, 4), color: '#f2ede0', at: [0, 1.9, 0], turn: [Math.PI / 2, 0, 0] });
  cloths.forEach((color, i) => {
    const wide = 2.9 / cloths.length;
    const tall = [0.95, 0.7, 1.1, 0.8][i % 4]!;
    parts.push({ shape: slab(0.03, tall, wide * 0.84), color, at: [0, 1.9 - tall / 2, -1.45 + (i + 0.5) * wide] });
    parts.push({ shape: slab(0.035, tall * 0.12, wide * 0.84), color: '#fff3d9', at: [0, 1.9 - tall * 0.82, -1.45 + (i + 0.5) * wide] });
  });
  return build(parts);
}

/** A bicycle on its stand. */
export function bicycle(color: string): THREE.BufferGeometry {
  const tube = (from: readonly [number, number], to: readonly [number, number], thick = 0.025): Part => {
    const [dz, dy] = [to[0] - from[0], to[1] - from[1]];
    return { shape: rod(thick, thick, Math.hypot(dz, dy), 6), color, at: [0, (from[1] + to[1]) / 2, (from[0] + to[0]) / 2], turn: [Math.atan2(dz, dy), 0, 0] };
  };
  const wheels = [-0.52, 0.52].flatMap((z): Part[] => [
    { shape: new THREE.TorusGeometry(0.33, 0.026, 6, 22), color: '#22292b', at: [0, 0.35, z], turn: [0, Math.PI / 2, 0] },
    { shape: new THREE.TorusGeometry(0.3, 0.01, 4, 22), color: '#cfd6d2', at: [0, 0.35, z], turn: [0, Math.PI / 2, 0] },
    ...[0, 1, 2].map((i): Part => ({ shape: slab(0.008, 0.6, 0.012), color: '#cfd6d2', at: [0, 0.35, z], turn: [(i * Math.PI) / 3, 0, 0] }))
  ]);
  return build([
    ...wheels,
    tube([0.52, 0.35], [0.12, 0.86]),
    tube([0.52, 0.35], [0.05, 0.32]),
    tube([0.05, 0.32], [0.16, 0.9]),
    tube([0.12, 0.84], [-0.34, 0.82]),
    tube([0.05, 0.32], [-0.34, 0.76]),
    tube([-0.52, 0.35], [-0.32, 1.0]),
    { shape: slab(0.52, 0.03, 0.03), color: '#39454a', at: [0, 1.0, -0.3] },
    { shape: box(0.14, 0.06, 0.26, 0.03), color: '#4a332a', at: [0, 0.94, 0.17] },
    { shape: slab(0.34, 0.24, 0.26), color: '#b98d5b', at: [0, 0.86, -0.56] }
  ]);
}

/** Pots with trailing leaves under a beam. */
export function hangingPlants(leaf: string, bloom: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const z of [-1.3, 1.3]) parts.push({ shape: slab(0.1, 2.3, 0.1), color: WOOD, at: [0, 1.15, z] });
  parts.push({ shape: slab(0.12, 0.12, 3), color: PALE, at: [0, 2.32, 0] });
  for (const [i, z] of [-0.85, 0, 0.85].entries()) {
    parts.push({ shape: rod(0.01, 0.01, 0.5, 4), color: '#4c4038', at: [0, 2.02, z] });
    parts.push({ shape: rod(0.18, 0.13, 0.2, 10), color: '#c06a45', at: [0, 1.7, z] });
    for (let k = 0; k < 6; k++) {
      const angle = (k / 6) * Math.PI * 2 + i;
      parts.push({ shape: limb(0.07, 0.03, 0.34 + (k % 3) * 0.12, 6), color: leaf, at: [Math.cos(angle) * 0.17, 1.8, z + Math.sin(angle) * 0.17] });
      if (k % 2 === 0) parts.push({ shape: ball(0.05, 6), color: bloom, at: [Math.cos(angle) * 0.2, 1.84, z + Math.sin(angle) * 0.2] });
    }
  }
  return build(parts);
}

/** A glazed water jar with a lid. */
export function jar(color = '#a9603f'): THREE.BufferGeometry {
  const outline = [[0.001, 0], [0.24, 0], [0.38, 0.28], [0.4, 0.5], [0.3, 0.74], [0.25, 0.8], [0.29, 0.86], [0.001, 0.86]].map(([x, y]) => new THREE.Vector2(x, y));
  return build([
    { shape: new THREE.LatheGeometry(outline, 18), color: '#7a4029', top: color },
    { shape: rod(0.3, 0.31, 0.05, 16), color: PALE, at: [0, 0.89, 0] }
  ]);
}

/** A round stack of straw. */
export function strawStack(): THREE.BufferGeometry {
  const outline = [[0.001, 0], [1.15, 0], [1.25, 0.5], [1.0, 1.25], [0.45, 1.9], [0.001, 2.2]].map(([x, y]) => new THREE.Vector2(x, y));
  return build([
    { shape: new THREE.LatheGeometry(outline, 14), color: '#c18f36', top: '#f2cf72' },
    { shape: rod(0.04, 0.05, 0.7, 6), color: WOOD, at: [0, 2.35, 0] }
  ]);
}

/** Birds far away: two bent wings each. */
export function birds(count: number, spread: number): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < count; i++) {
    const at: [number, number, number] = [Math.sin(i * 2.4) * spread, 9 + (i % 4) * 0.9 + Math.cos(i * 1.7), Math.cos(i * 1.9) * spread];
    for (const side of [-1, 1]) {
      parts.push({ shape: slab(0.42, 0.03, 0.13), color: '#ffffff', at: [at[0] + side * 0.19, at[1] + 0.07, at[2]], turn: [0, side * 0.25, side * 0.4] });
    }
    parts.push({ shape: ball(0.07, 6), color: '#f4f1e6', at, scale: [0.8, 0.8, 2] });
  }
  return build(parts);
}

/** A sign with an arrow that points along the way. It has no words, so nobody has to read. */
export function wayMark(board: string, arrow: string): THREE.BufferGeometry {
  const outline = new THREE.Shape(([[-0.3, -0.09], [0.08, -0.09], [0.08, -0.24], [0.36, 0], [0.08, 0.24], [0.08, 0.09], [-0.3, 0.09]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  return build([
    { shape: slab(0.1, 1.9, 0.1), color: WOOD, at: [0, 0.95, 0] },
    { shape: box(1.05, 0.66, 0.08, 0.04), color: board, at: [0, 1.62, 0.06] },
    { shape: new THREE.ShapeGeometry(outline), color: arrow, at: [0, 1.62, 0.11], turn: [0, 0, Math.PI / 2] }
  ]);
}

/** The side of a bridge with a round opening, six metres long. */
export function girder(stone: string, shade: string): THREE.BufferGeometry {
  const outline = new THREE.Shape(([[-3.01, 0], [-3.01, -2.6], [-2.2, -2.6]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  outline.absarc(0, -2.6, 2.2, Math.PI, 0, true);
  outline.lineTo(3.01, -2.6);
  outline.lineTo(3.01, 0);
  return build([
    { shape: new THREE.ExtrudeGeometry(outline, { depth: 0.36, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.18), color: shade, top: stone, turn: [0, Math.PI / 2, 0] },
    { shape: slab(0.52, 0.16, 6.02), color: stone, at: [0, 0.02, 0] }
  ]);
}

export const stones = (color: string): THREE.BufferGeometry =>
  build(
    ([[0, 0, 0.26], [0.34, 0.12, 0.17], [-0.2, 0.28, 0.13]] as const).map(([x, z, size], i): Part => ({
      shape: new THREE.IcosahedronGeometry(size, 1),
      color: '#857b69',
      top: color,
      at: [x, size * 0.42, z],
      turn: [i, i * 2, 0],
      scale: [1.25, 0.75, 1]
    }))
  );
