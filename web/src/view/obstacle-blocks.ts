import * as THREE from 'three';
import { BLOCK_DEPTH, INK, stripes, WIDTH, type ObstacleColors } from './obstacle-parts';
import { ball, box, build, rod, type Part } from './shapes';

const FRONT = BLOCK_DEPTH / 2;

/** A covered service cart. It fills its lane, so there is no way but around it. */
function cart(colors: ObstacleColors): THREE.BufferGeometry {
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
    { shape: box(WIDTH, 1.45, 0.12, 0.06), color: colors.frame, at: [0, 1.05, FRONT - 0.06] },
    ...stripes(WIDTH - 0.16, 0.5, 0.78, FRONT + 0.012, 7, [colors.warning, '#fff7e6']),
    { shape: ball(0.09), color: '#fff3bd', at: [-WIDTH / 2 + 0.24, 1.48, FRONT], scale: [1, 1, 0.5] },
    { shape: ball(0.09), color: '#fff3bd', at: [WIDTH / 2 - 0.24, 1.48, FRONT], scale: [1, 1, 0.5] }
  ]);
}

/** Stacked crates on a flat trolley. */
function crates(colors: ObstacleColors): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: box(WIDTH, 0.16, BLOCK_DEPTH - 0.06, 0.05), color: colors.frame, at: [0, 0.3, 0] },
    { shape: box(WIDTH, 0.34, 0.1, 0.04), color: colors.warning, at: [0, 0.32, FRONT - 0.05] }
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
    const z = FRONT - 0.14 - depth / 2 - i * (depth + 0.06);
    crate(-WIDTH / 4, 0.38, z, WIDTH / 2 - 0.05, 0.72, depth, colors.body);
    crate(WIDTH / 4, 0.38, z, WIDTH / 2 - 0.05, 0.72, depth, colors.cover);
    crate(i % 2 === 0 ? 0.12 : -0.14, 1.12, z, WIDTH * 0.62, 0.6, depth * 0.9, i % 2 === 0 ? colors.cover : colors.body);
  }
  return build(parts);
}

/** Two rows of filled barriers on top of each other, as they stand around a building site. */
function panels(colors: ObstacleColors): THREE.BufferGeometry {
  const parts: Part[] = [];
  const outline = new THREE.Shape(([[-0.34, 0], [0.34, 0], [0.3, 0.18], [0.15, 0.4], [0.13, 0.86], [-0.13, 0.86], [-0.15, 0.4], [-0.3, 0.18]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  const barrier = (z: number, color: string, y = 0) => {
    const shape = new THREE.ExtrudeGeometry(outline, { depth: WIDTH - 0.06, bevelEnabled: false }).translate(0, 0, -(WIDTH - 0.06) / 2).rotateY(Math.PI / 2);
    parts.push({ shape, color, at: [0, y, z] });
  };
  for (const [i, share] of [-1, 0, 1].entries()) barrier(share * (FRONT - 0.36), i % 2 === 0 ? colors.warning : colors.cover);
  parts.push({ shape: box(WIDTH, 0.1, BLOCK_DEPTH - 0.2, 0.03), color: colors.frame, at: [0, 0.9, 0] });
  parts.push({ shape: box(WIDTH, 0.72, 0.14, 0.05), color: colors.body, at: [0, 1.32, FRONT - 0.22] });
  parts.push(...stripes(WIDTH - 0.14, 0.44, 1.32, FRONT - 0.14, 7, [colors.warning, '#fff7e6']));
  for (const side of [-1, 1]) {
    parts.push({ shape: box(0.12, 0.86, BLOCK_DEPTH - 0.4, 0.04), color: colors.body, at: [side * (WIDTH / 2 - 0.07), 1.3, 0] });
    parts.push({ shape: rod(0.1, 0.12, 0.16, 10), color: '#ffcf6b', at: [side * (WIDTH / 2 - 0.16), 1.8, FRONT - 0.2] });
  }
  return build(parts);
}

/** A flat electric wagon with a rounded cabin, for the platforms of a station. */
function wagon(colors: ObstacleColors): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: box(WIDTH, 0.62, BLOCK_DEPTH - 0.06, 0.16), color: colors.body, at: [0, 0.6, 0] },
    { shape: box(WIDTH + 0.05, 0.14, BLOCK_DEPTH - 0.02, 0.06), color: colors.light, at: [0, 0.42, 0] },
    { shape: box(WIDTH - 0.14, 0.95, BLOCK_DEPTH * 0.42, 0.18), color: colors.cover, at: [0, 1.32, FRONT - BLOCK_DEPTH * 0.23] },
    { shape: box(WIDTH - 0.32, 0.5, 0.08, 0.04), color: '#2d4866', at: [0, 1.42, FRONT - 0.05] },
    { shape: box(WIDTH, 0.12, BLOCK_DEPTH * 0.48, 0.05), color: colors.frame, at: [0, 1.86, FRONT - BLOCK_DEPTH * 0.23] },
    ...stripes(WIDTH - 0.3, 0.3, 0.74, FRONT + 0.005, 7, [colors.warning, '#fff7e6'])
  ];
  for (const [i, x] of [-0.42, 0.42].entries()) {
    parts.push({ shape: box(0.72, 0.62 + i * 0.16, BLOCK_DEPTH * 0.4, 0.06), color: i === 0 ? colors.light : colors.warning, at: [x, 1.2 + i * 0.08, -FRONT + BLOCK_DEPTH * 0.24] });
    parts.push({ shape: ball(0.09), color: '#fff3bd', at: [x * 1.7, 1.02, FRONT - 0.02], scale: [1, 1, 0.5] });
  }
  for (const side of [-1, 1]) for (const along of [-0.3, 0.3]) parts.push({ shape: rod(0.25, 0.25, 0.14, 16), color: INK, at: [side * (WIDTH / 2 - 0.08), 0.25, along * BLOCK_DEPTH], turn: [0, 0, Math.PI / 2] });
  return build(parts);
}

/** Cut poles on a cradle. Their ends face the runner. */
function timber(colors: ObstacleColors): THREE.BufferGeometry {
  const radius = WIDTH / 8;
  const parts: Part[] = [];
  for (let row = 0; row < 4; row++) {
    const count = 4 - Math.min(row, 2);
    for (let i = 0; i < count; i++) {
      const at: [number, number, number] = [(i - (count - 1) / 2) * radius * 2, 0.24 + radius + row * radius * 1.74, ((i + row) % 2) * 0.06 - 0.04];
      parts.push({ shape: rod(radius * 0.97, radius * 0.97, BLOCK_DEPTH - 0.14, 14), color: colors.frame, at, turn: [Math.PI / 2, 0, 0] });
      parts.push({ shape: rod(radius * 0.84, radius * 0.84, BLOCK_DEPTH - 0.1, 14), color: colors.light, at, turn: [Math.PI / 2, 0, 0] });
      parts.push({ shape: rod(radius * 0.4, radius * 0.4, BLOCK_DEPTH - 0.08, 10), color: colors.cover, at, turn: [Math.PI / 2, 0, 0] });
    }
  }
  for (const along of [-1, 1]) {
    const z = along * (FRONT - 0.3);
    parts.push({ shape: box(WIDTH, 0.2, 0.26, 0.04), color: colors.body, at: [0, 0.12, z] });
    for (const side of [-1, 1]) parts.push({ shape: box(0.12, 1.9, 0.2, 0.04), color: colors.body, at: [side * (WIDTH / 2 - 0.02), 0.95, z] });
    parts.push({ shape: box(WIDTH + 0.06, 0.16, 0.22, 0.04), color: colors.warning, at: [0, 1.62, z] });
  }
  return build(parts);
}

/** Barrels in two layers on a low cart. */
function barrels(colors: ObstacleColors): THREE.BufferGeometry {
  const outline = [[0.001, 0], [0.34, 0], [0.42, 0.22], [0.45, 0.42], [0.42, 0.62], [0.34, 0.84], [0.001, 0.84]].map(([x, y]) => new THREE.Vector2(x, y));
  const parts: Part[] = [
    { shape: box(WIDTH, 0.16, BLOCK_DEPTH - 0.06, 0.05), color: colors.frame, at: [0, 0.3, 0] },
    { shape: box(WIDTH, 0.34, 0.1, 0.04), color: colors.warning, at: [0, 0.32, FRONT - 0.05] }
  ];
  const barrel = (x: number, y: number, z: number, color: string) => {
    parts.push({ shape: new THREE.LatheGeometry(outline, 16), color, at: [x, y, z] });
    for (const level of [0.14, 0.7]) parts.push({ shape: rod(0.425, 0.425, 0.07, 16), color: colors.light, at: [x, y + level, z] });
  };
  for (let i = 0; i < 3; i++) {
    const z = (i - 1) * (BLOCK_DEPTH / 3 - 0.02);
    for (const side of [-1, 1]) barrel(side * (WIDTH / 4), 0.38, z, side < 0 ? colors.body : colors.cover);
    barrel((i - 1) * 0.12, 1.22, z, i % 2 === 0 ? colors.cover : colors.body);
  }
  for (const side of [-1, 1]) for (const along of [-0.36, 0.36]) parts.push({ shape: rod(0.18, 0.18, 0.12, 14), color: INK, at: [side * (WIDTH / 2 - 0.16), 0.18, along * BLOCK_DEPTH], turn: [0, 0, Math.PI / 2] });
  return build(parts);
}

/** An empty dinghy upside down on its trailer, waiting for new paint. */
function dinghy(colors: ObstacleColors): THREE.BufferGeometry {
  const rib = new THREE.Shape();
  rib.moveTo(-WIDTH / 2, 0);
  rib.quadraticCurveTo(-WIDTH / 2 + 0.04, 0.72, 0, 0.92);
  rib.quadraticCurveTo(WIDTH / 2 - 0.04, 0.72, WIDTH / 2, 0);
  const long = BLOCK_DEPTH - 0.24;
  const hull = (depth: number, scale: number, color: string, y: number): Part => ({
    shape: new THREE.ExtrudeGeometry(rib, { depth, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -depth / 2),
    color,
    at: [0, y, 0],
    scale: [scale, scale, 1]
  });
  const parts: Part[] = [
    hull(long, 1, colors.body, 0.86),
    hull(long + 0.1, 0.9, colors.cover, 0.86),
    { shape: box(WIDTH + 0.04, 0.16, long + 0.06, 0.05), color: colors.warning, at: [0, 0.86, 0] },
    { shape: box(0.12, 0.14, long, 0.04), color: colors.light, at: [0, 1.8, 0] },
    { shape: box(WIDTH - 0.2, 0.14, BLOCK_DEPTH - 0.1, 0.05), color: colors.frame, at: [0, 0.4, 0] },
    ...stripes(WIDTH - 0.2, 0.3, 0.6, FRONT - 0.04, 7, [colors.warning, '#fff7e6']),
    { shape: box(WIDTH - 0.16, 0.34, 0.08, 0.03), color: colors.frame, at: [0, 0.6, FRONT - 0.1] }
  ];
  for (const side of [-1, 1]) for (const along of [-0.3, 0.3]) parts.push({ shape: rod(0.27, 0.27, 0.14, 16), color: INK, at: [side * (WIDTH / 2 - 0.08), 0.27, along * BLOCK_DEPTH], turn: [0, 0, Math.PI / 2] });
  return build(parts);
}

/** What may stand in a lane so that there is no way but around it. */
export const BLOCKS = { cart, crates, panels, wagon, timber, barrels, dinghy } as const;
export type BlockKind = keyof typeof BLOCKS;
