import * as THREE from 'three';
import { box, build, rod, slab, type Part } from '../../shapes';
import { gable } from './houses';

/** Colours of an invented line. */
export interface TrainColors {
  readonly body: string;
  readonly band: string;
  readonly roof: string;
}

/** A closed railway beside the way: ballast, sleepers and two rails. One piece is six metres long. */
export function rails(): THREE.BufferGeometry {
  const bed = new THREE.Shape(([[-1.5, 0], [1.5, 0], [1.05, 0.26], [-1.05, 0.26]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  const parts: Part[] = [{ shape: new THREE.ExtrudeGeometry(bed, { depth: 6.04, bevelEnabled: false }).translate(0, 0, -3.02), color: '#8d8377', top: '#b1a698' }];
  for (let i = 0; i < 8; i++) parts.push({ shape: slab(1.9, 0.1, 0.26), color: '#6b4d38', at: [0, 0.29, -2.62 + i * 0.75] });
  for (const x of [-0.6, 0.6]) {
    parts.push({ shape: slab(0.07, 0.12, 6.04), color: '#75675d', at: [x, 0.4, 0] });
    parts.push({ shape: slab(0.09, 0.03, 6.04), color: '#d3dadb', at: [x, 0.47, 0] });
  }
  return build(parts);
}

/** The end of the line. */
export function bufferStop(): THREE.BufferGeometry {
  const parts: Part[] = [{ shape: box(1.9, 0.42, 0.26, 0.05), color: '#fff1cf', at: [0, 1.0, 0] }];
  for (const x of [-0.72, 0, 0.72]) parts.push({ shape: box(0.34, 0.44, 0.28, 0.03), color: '#d9483b', at: [x, 1.0, 0] });
  for (const x of [-0.6, 0.6]) {
    parts.push({ shape: slab(0.16, 1.05, 0.16), color: '#5b4030', at: [x, 0.62, -0.05] });
    parts.push({ shape: slab(0.12, 1.25, 0.12), color: '#5b4030', at: [x, 0.62, -0.5], turn: [0.85, 0, 0] });
  }
  return build(parts);
}

/** A carriage with rounded corners and large windows. */
export function carriage({ body, band, roof }: TrainColors): THREE.BufferGeometry {
  const length = 8.6;
  const parts: Part[] = [
    { shape: box(2.1, 1.05, length, 0.12), color: body, at: [0, 1.25, 0] },
    { shape: box(2.14, 0.2, length + 0.02, 0.06), color: band, at: [0, 1.36, 0] },
    { shape: box(2.02, 0.9, length - 0.06, 0.1), color: '#244a55', top: '#4b8391', at: [0, 2.12, 0] },
    { shape: box(2.22, 0.36, length + 0.1, 0.17), color: roof, at: [0, 2.66, 0] },
    { shape: slab(1.7, 0.3, length - 0.8), color: '#2b3336', at: [0, 0.66, 0] }
  ];
  for (let i = 0; i <= 6; i++) parts.push({ shape: slab(2.1, 0.92, i % 3 === 0 ? 0.5 : 0.18), color: body, at: [0, 2.12, -length / 2 + 0.26 + i * ((length - 0.52) / 6)] });
  for (const z of [-3, -2, 2, 3]) for (const x of [-0.62, 0.62]) parts.push({ shape: rod(0.34, 0.34, 0.12, 14), color: '#3b4447', at: [x, 0.62, z], turn: [0, 0, Math.PI / 2] });
  for (const z of [-1, 1]) for (const x of [-0.62, 0.62]) parts.push({ shape: rod(0.1, 0.1, 0.05, 10), color: '#fff1b8', at: [x, 1.05, (z * length) / 2 + z * 0.01], turn: [Math.PI / 2, 0, 0] });
  return build(parts);
}

/** A small country platform with a wooden roof, eight metres long. Its open side looks along x. */
export function platform(colors: { roof: string; ridge: string; post: string; floor: string }): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: slab(3, 0.62, 8.04), color: '#a9977c', top: colors.floor, at: [0, 0.31, 0] },
    { shape: slab(0.22, 0.05, 8.04), color: '#f7d774', at: [1.35, 0.64, 0] },
    { shape: slab(0.12, 2.1, 7.6), color: '#f4e6c4', at: [-1.35, 1.7, 0] },
    { shape: slab(0.14, 0.5, 7.6), color: colors.post, at: [-1.35, 0.88, 0] }
  ];
  for (const z of [-3.6, -1.2, 1.2, 3.6]) {
    parts.push({ shape: slab(0.16, 2.5, 0.16), color: colors.post, at: [0.9, 1.85, z] });
    parts.push({ shape: slab(0.1, 0.9, 0.1), color: colors.post, at: [0.6, 2.8, z], turn: [0, 0, 0.8] });
  }
  for (const z of [-2.4, 0, 2.4]) {
    parts.push({ shape: slab(0.1, 1, 1.1), color: '#2f5d5b', at: [-1.28, 1.95, z] });
    parts.push({ shape: slab(0.12, 1.1, 0.08), color: colors.post, at: [-1.26, 1.95, z] });
  }
  for (const z of [-2.4, 2.4]) {
    parts.push({ shape: slab(0.45, 0.08, 1.6), color: '#b98d5b', at: [-0.9, 1.06, z] });
    for (const k of [-0.6, 0.6]) parts.push({ shape: slab(0.4, 0.4, 0.08), color: '#5b4030', at: [-0.9, 0.84, z + k] });
  }
  parts.push(...gable(8, 3.5, 1.05, [-0.1, 3.05, 0], { roof: colors.roof, ridge: colors.ridge, end: '#f4e6c4' }, true));
  return build(parts);
}

/** A lamp on a post with a curved arm. */
export function lamp(post: string, glow = '#ffe9a6'): THREE.BufferGeometry {
  const arm = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 3.2, 0), new THREE.Vector3(0, 3.75, 0), new THREE.Vector3(0.6, 3.6, 0));
  return build([
    { shape: rod(0.05, 0.09, 3.3, 8), color: post, at: [0, 1.65, 0] },
    { shape: rod(0.13, 0.16, 0.3, 8), color: post, at: [0, 0.15, 0] },
    { shape: new THREE.TubeGeometry(arm, 8, 0.035, 6), color: post },
    { shape: new THREE.ConeGeometry(0.26, 0.22, 12), color: post, at: [0.6, 3.52, 0] },
    { shape: new THREE.SphereGeometry(0.13, 10, 8), color: glow, at: [0.6, 3.38, 0] }
  ]);
}

/** A roof across the way on tall posts, eight metres long. It is higher than the camera ever goes. */
export function hall(colors: { roof: string; ridge: string; post: string; end: string }): THREE.BufferGeometry {
  const high = 5;
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-3.2, 3.2]) {
      parts.push({ shape: box(0.3, high, 0.3, 0.05), color: colors.post, at: [side * 4.3, high / 2, z] });
      parts.push({ shape: box(0.5, 0.5, 0.5, 0.06), color: colors.end, at: [side * 4.3, 0.25, z] });
      parts.push({ shape: slab(0.16, 1.7, 0.16), color: colors.post, at: [side * 3.75, high - 0.55, z], turn: [0, 0, side * 0.8] });
    }
    parts.push({ shape: slab(0.24, 0.26, 8), color: colors.post, at: [side * 4.3, high, 0] });
  }
  for (const z of [-3.2, 0, 3.2]) parts.push({ shape: slab(8.8, 0.22, 0.2), color: colors.post, at: [0, high + 0.1, z] });
  parts.push(...gable(8, 9.2, 2, [0, high + 0.2, 0], colors, true));
  for (const x of [-1.9, 1.9]) {
    parts.push({ shape: rod(0.02, 0.02, 0.5, 4), color: '#3a3330', at: [x, high - 0.2, 3.2] });
    parts.push({ shape: new THREE.ConeGeometry(0.3, 0.24, 12), color: '#2f5d5b', at: [x, high - 0.5, 3.2] });
    parts.push({ shape: new THREE.SphereGeometry(0.14, 10, 8), color: '#ffe9a6', at: [x, high - 0.66, 3.2] });
  }
  return build(parts);
}
