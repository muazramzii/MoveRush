import * as THREE from 'three';
import { box, build, rod, slab, type Part } from '../../shapes';

/** Colours of an invented city line. */
export interface MetroColors {
  readonly body: string;
  readonly band: string;
  readonly glass: string;
}

const LENGTH = 10;

/** A light train with a sloping nose at both ends. */
export function metro({ body, band, glass }: MetroColors): THREE.BufferGeometry {
  const side = new THREE.Shape(
    ([[-LENGTH / 2, 0.5], [LENGTH / 2, 0.5], [LENGTH / 2 + 0.1, 1.2], [LENGTH / 2 - 0.9, 2.75], [-LENGTH / 2 + 0.9, 2.75], [-LENGTH / 2 - 0.1, 1.2]] as const).map(([x, y]) => new THREE.Vector2(x, y))
  );
  const hull = new THREE.ExtrudeGeometry(side, { depth: 2.1, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -1.05).rotateY(Math.PI / 2);
  const parts: Part[] = [
    { shape: hull, color: body },
    { shape: slab(2.3, 0.86, LENGTH - 2.1), color: glass, at: [0, 1.95, 0] },
    { shape: slab(2.3, 0.16, LENGTH - 0.3), color: band, at: [0, 1.3, 0] },
    { shape: slab(1.8, 0.5, LENGTH - 1.2), color: '#22364a', at: [0, 0.42, 0] },
    { shape: box(1.5, 0.24, LENGTH - 3, 0.08), color: '#c3d3dc', at: [0, 2.9, 0] }
  ];
  for (const z of [-3.1, -1.05, 1.05, 3.1]) parts.push({ shape: slab(2.32, 0.9, 0.16), color: body, at: [0, 1.95, z] });
  for (const z of [-1, 1]) parts.push({ shape: slab(1.7, 0.95, 0.06), color: glass, at: [0, 2.0, z * (LENGTH / 2 - 0.42)], turn: [z * -0.53, 0, 0] });
  return build(parts);
}

/** Rooms full of light, and lamps at the front. */
export const metroLights = (): THREE.BufferGeometry =>
  build([
    ...[-3.55, -2.08, 0, 2.08, 3.55].map((z, i): Part => ({ shape: slab(2.34, 0.6, i === 0 || i === 4 ? 0.7 : 1.7), color: '#ffe2ab', top: '#fff6df', at: [0, 1.95, z] })),
    ...[-1, 1].flatMap(z => [-0.7, 0.7].map((x): Part => ({ shape: slab(0.34, 0.14, 0.05), color: '#ffffff', at: [x, 1.05, z * (LENGTH / 2 + 0.17)] })))
  ]);

const HALL = { half: 7.4, high: 7.2, length: 8 };
const RIBS = 12;
const arch = (share: number, lift = 0): readonly [number, number] => {
  const angle = Math.PI * share;
  return [-Math.cos(angle) * (HALL.half + lift), 1.2 + Math.sin(angle) ** 0.8 * (HALL.high - 1.2 + lift)];
};

/** A light roof over the way and its platforms, eight metres long. */
export function stationHall(frame: string, roof: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  const beam = (share: number, next: number, z: number, thick: number, deep: number, color: string, lift = 0) => {
    const [[x1, y1], [x2, y2]] = [arch(share, lift), arch(next, lift)];
    parts.push({ shape: slab(Math.hypot(x2 - x1, y2 - y1) + 0.06, thick, deep), color, at: [(x1 + x2) / 2, (y1 + y2) / 2, z], turn: [0, 0, Math.atan2(y2 - y1, x2 - x1)] });
  };
  for (let i = 0; i < RIBS; i++) {
    for (const z of [-3.6, 0.4]) beam(i / RIBS, (i + 1) / RIBS, z, 0.24, 0.3, frame);
    // Every third field stays open to the sky.
    if (i % 3 !== 1) beam(i / RIBS, (i + 1) / RIBS, 0, 0.08, HALL.length, roof, 0.2);
  }
  for (const side of [-1, 1]) for (const z of [-3.6, 0.4]) parts.push({ shape: box(0.5, 1.4, 0.6, 0.08), color: frame, at: [side * HALL.half, 0.7, z] });
  return build(parts);
}

export const stationHallLights = (color: string): THREE.BufferGeometry =>
  build([0.28, 0.72].map((share): Part => ({ shape: slab(0.18, 0.08, HALL.length - 1), color, at: [arch(share)[0], arch(share)[1] - 0.16, 0] })));

/** A raised platform beside the way, eight metres long. Its edge looks along x. */
export const cityPlatform = (floor: string, wall: string): THREE.BufferGeometry =>
  build([
    { shape: slab(2.6, 0.5, 8.02), color: '#7f94a8', top: floor, at: [0, 0.25, 0] },
    { shape: slab(0.2, 0.05, 8.02), color: '#ffd471', at: [1.1, 0.52, 0] },
    { shape: slab(0.12, 1.9, 7.6), color: wall, at: [-1.2, 1.45, 0] },
    ...[-2.4, 0, 2.4].flatMap((z): Part[] => [
      { shape: slab(0.14, 1.1, 1.8), color: '#eaf5f4', at: [-1.14, 1.6, z] },
      { shape: slab(0.44, 0.08, 1.5), color: '#ff9862', at: [-0.7, 0.92, z] },
      { shape: slab(0.3, 0.4, 0.1), color: '#3f566d', at: [-0.7, 0.7, z] }
    ])
  ]);

/** A bridge overhead on round columns, nine metres long. */
export const flyover = (stone: string, shade: string, band: string): THREE.BufferGeometry =>
  build([
    { shape: slab(24, 1.1, 9), color: shade, top: stone, at: [0, 6.2, 0] },
    { shape: slab(24.2, 0.5, 9.2), color: stone, at: [0, 6.9, 0] },
    { shape: slab(16, 0.7, 1.1), color: shade, at: [0, 5.4, 0] },
    ...[-1, 1].flatMap((side): Part[] => [
      { shape: rod(0.5, 0.5, 5.2, 14), color: stone, at: [side * 5.2, 2.6, 0] },
      { shape: rod(0.53, 0.53, 0.5, 14), color: band, at: [side * 5.2, 1.4, 0] },
      { shape: rod(0.7, 0.7, 0.3, 14), color: shade, at: [side * 5.2, 0.15, 0] }
    ])
  ]);

export const flyoverLights = (color: string): THREE.BufferGeometry => build([-3, 3].map((x): Part => ({ shape: slab(0.3, 0.08, 7), color, at: [x, 5.6, 0] })));

/** A wall with a picture of coloured fields, nine metres long. It looks along x. */
export function colorWall(colors: readonly string[], base: string): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: slab(0.4, 4.6, 9.02), color: base, at: [0, 2.3, 0] },
    { shape: slab(0.5, 0.3, 9.04), color: '#eaf5f4', at: [0, 4.6, 0] }
  ];
  for (let i = 0; i < 12; i++) {
    const high = 0.7 + ((i * 5) % 7) * 0.42;
    parts.push({ shape: slab(0.06, high, 0.62), color: colors[i % colors.length]!, at: [0.22, 0.6 + high / 2, -4.1 + i * 0.745] });
  }
  return build(parts);
}
