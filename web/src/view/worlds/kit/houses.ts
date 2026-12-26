import * as THREE from 'three';
import { build, rod, slab, type Part } from '../../shapes';

export interface HouseColors {
  readonly wall: string;
  readonly trim: string;
  readonly roof: string;
  readonly ridge: string;
  readonly shutter: string;
}

const WOOD = { dark: '#5b4030', middle: '#7a573d', light: '#a67c52' };

type Place = readonly [x: number, y: number, z: number];

/** Two slopes and the triangles under them. The ridge runs from side to side, the front looks along z. */
export function gable(width: number, depth: number, height: number, [x, y, z]: Place, colors: { roof: string; ridge: string; end: string }, isSideways = false): Part[] {
  const eave = 0.35;
  const half = depth / 2 + eave;
  const slope = Math.atan2(height, depth / 2);
  const length = half / Math.cos(slope);
  const turn = isSideways ? Math.PI / 2 : 0;
  const put = (part: Part): Part => {
    // Every part is turned as a whole around the middle of the roof.
    const holder = new THREE.Object3D();
    holder.position.set(...(part.at ?? [0, 0, 0]));
    holder.rotation.set(...(part.turn ?? [0, 0, 0]));
    holder.updateMatrix();
    const shape = part.shape.index ? part.shape.toNonIndexed() : part.shape;
    shape.applyMatrix4(holder.matrix).applyMatrix4(new THREE.Matrix4().makeRotationY(turn));
    return { ...part, shape, at: [x, y, z], turn: [0, 0, 0] };
  };
  const slopes = [-1, 1].map(side =>
    put({
      shape: slab(width + 0.7, 0.09, length),
      color: colors.roof,
      at: [0, height - (Math.sin(slope) * length) / 2, (side * Math.cos(slope) * length) / 2],
      turn: [side * slope, 0, 0]
    })
  );
  // Battens show that the roof is laid in rows.
  const rows = [-1, 1].flatMap(side =>
    [0.25, 0.5, 0.75, 0.97].map(share =>
      put({
        shape: slab(width + 0.74, 0.05, 0.07),
        color: colors.ridge,
        at: [0, height - Math.sin(slope) * length * share + 0.06, side * Math.cos(slope) * length * share],
        turn: [side * slope, 0, 0]
      })
    )
  );
  const end = new THREE.Shape([new THREE.Vector2(-depth / 2, 0), new THREE.Vector2(depth / 2, 0), new THREE.Vector2(0, height)]);
  const wall = put({ shape: new THREE.ExtrudeGeometry(end, { depth: width - 0.1, bevelEnabled: false }).translate(0, 0, -(width - 0.1) / 2), color: colors.end, turn: [0, Math.PI / 2, 0] });
  const ridge = put({ shape: slab(width + 0.8, 0.13, 0.2), color: colors.ridge, at: [0, height + 0.04, 0] });
  const boards = [-1, 1].flatMap(side =>
    [-1, 1].map(slopeSide =>
      put({
        shape: slab(0.07, 0.2, length + 0.06),
        color: colors.ridge,
        at: [side * (width / 2 + 0.36), height - (Math.sin(slope) * length) / 2, (slopeSide * Math.cos(slope) * length) / 2],
        turn: [slopeSide * slope, 0, 0]
      })
    )
  );
  return [...slopes, ...rows, wall, ridge, ...boards];
}

/** A window with open shutters and slats above it. */
function opening([x, y, z]: Place, width: number, height: number, { trim, shutter }: HouseColors): Part[] {
  const parts: Part[] = [
    { shape: slab(width + 0.14, height + 0.14, 0.08), color: trim, at: [x, y, z] },
    { shape: slab(width, height, 0.1), color: '#2d2a2b', top: '#51423a', at: [x, y, z + 0.01] },
    { shape: slab(width, 0.06, 0.13), color: trim, at: [x, y + height * 0.22, z + 0.01] }
  ];
  for (const side of [-1, 1]) {
    parts.push({ shape: slab(width * 0.48, height * 0.98, 0.05), color: shutter, at: [x + side * width * 0.72, y, z + 0.13], turn: [0, side * -0.5, 0] });
  }
  return parts;
}

/** A wooden house on stilts with a covered porch. Its proportions are invented, the building method is the traditional one. */
export function stiltHouse(colors: HouseColors, isMirrored = false): THREE.BufferGeometry {
  const [width, depth, stilt, wall] = [6.2, 4.2, 1.25, 2.15];
  const porch = { x: isMirrored ? -1.45 : 1.45, width: 2.6, depth: 1.9 };
  const front = depth / 2;
  const roof = { roof: colors.roof, ridge: colors.ridge, end: colors.wall };
  const parts: Part[] = [];
  for (const x of [-2.8, -0.95, 0.95, 2.8]) {
    for (const z of [-1.8, 0, 1.8]) {
      parts.push({ shape: slab(0.2, stilt, 0.2), color: WOOD.dark, top: WOOD.middle, at: [x, stilt / 2, z] });
      parts.push({ shape: rod(0.18, 0.22, 0.16, 6), color: '#a9a393', at: [x, 0.08, z] });
    }
  }
  parts.push({ shape: slab(width + 0.2, 0.16, depth + 0.2), color: WOOD.middle, at: [0, stilt, 0] });
  parts.push({ shape: slab(width, wall, depth), color: colors.wall, at: [0, stilt + wall / 2, 0] });
  // Lines between the boards.
  for (let i = 1; i < 6; i++) parts.push({ shape: slab(width + 0.02, 0.025, depth + 0.02), color: colors.trim, at: [0, stilt + (i * wall) / 6, 0] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push({ shape: slab(0.14, wall, 0.14), color: colors.trim, at: [(x * width) / 2, stilt + wall / 2, z * front] });
  parts.push(...opening([-porch.x - 0.55, stilt + 1.15, front], 0.75, 1.2, colors), ...opening([-porch.x + 1.05, stilt + 1.15, front], 0.75, 1.2, colors));
  parts.push(...gable(width, depth, 1.75, [0, stilt + wall, 0], roof));

  const deck = front + porch.depth / 2;
  parts.push({ shape: slab(porch.width, 0.14, porch.depth), color: WOOD.light, at: [porch.x, stilt - 0.05, deck] });
  for (const side of [-1, 1]) {
    const x = porch.x + side * (porch.width / 2 - 0.1);
    const z = front + porch.depth - 0.12;
    parts.push({ shape: slab(0.15, stilt + wall, 0.15), color: WOOD.middle, at: [x, (stilt + wall) / 2, z] });
    parts.push({ shape: slab(0.07, 0.08, porch.depth - 0.2), color: colors.trim, at: [x, stilt + 0.8, deck] });
    for (let i = 0; i < 6; i++) parts.push({ shape: slab(0.05, 0.75, 0.05), color: colors.trim, at: [x, stilt + 0.4, front + 0.2 + i * 0.29] });
  }
  parts.push({ shape: slab(0.95, 1.75, 0.1), color: colors.shutter, at: [porch.x, stilt + 0.9, front + 0.02] });
  parts.push({ shape: slab(1.15, 0.12, 0.14), color: colors.trim, at: [porch.x, stilt + 1.84, front + 0.02] });
  parts.push(...gable(porch.depth + 0.2, porch.width, 1.05, [porch.x, stilt + wall - 0.18, deck], roof, true));
  for (let i = 0; i < 5; i++) {
    parts.push({ shape: slab(1.3, 0.13, 0.32), color: i % 2 === 0 ? '#d9cbb0' : '#c8b795', at: [porch.x, stilt - 0.2 - i * 0.24, front + porch.depth + 0.14 + i * 0.27] });
  }
  return build(parts);
}

/** A roof on four posts with a bench, to rest beside a field. */
export function shelter(roofColor: string, ridge: string): THREE.BufferGeometry {
  const [width, depth, high] = [2.6, 2.1, 2.15];
  const parts: Part[] = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push({ shape: slab(0.13, high, 0.13), color: WOOD.dark, top: WOOD.light, at: [x * (width / 2 - 0.1), high / 2, z * (depth / 2 - 0.1)] });
  parts.push({ shape: slab(width, 0.12, depth), color: WOOD.light, at: [0, 0.55, 0] });
  parts.push({ shape: slab(width - 0.2, 0.09, 0.09), color: WOOD.middle, at: [0, 1.05, -depth / 2 + 0.1] });
  // Four slopes that meet in a point.
  parts.push({ shape: new THREE.ConeGeometry(2.25, 1.05, 4).rotateY(Math.PI / 4), color: roofColor, at: [0, high + 0.5, 0], scale: [1.05, 1, 0.9] });
  parts.push({ shape: rod(0.03, 0.12, 0.34, 6), color: ridge, at: [0, high + 1.12, 0] });
  return build(parts);
}

/** An open shed with a long roof and sheaves under it. */
export function harvestShed(roofColor: string, ridge: string): THREE.BufferGeometry {
  const [width, depth, high] = [8, 4.6, 2.9];
  const parts: Part[] = [];
  for (let i = 0; i < 5; i++) {
    for (const z of [-1, 1]) {
      const x = (i - 2) * 1.9;
      parts.push({ shape: slab(0.2, high, 0.2), color: WOOD.dark, top: WOOD.light, at: [x, high / 2, z * 2.1] });
      parts.push({ shape: slab(0.1, 0.9, 0.1), color: WOOD.middle, at: [x, high - 0.3, z * 1.8], turn: [z * 0.75, 0, 0] });
    }
  }
  parts.push({ shape: slab(width - 0.3, 0.2, depth - 0.5), color: '#b99f73', at: [0, 0.1, 0] });
  parts.push(...gable(width, depth, 1.5, [0, high, 0], { roof: roofColor, ridge, end: WOOD.light }));
  for (let i = 0; i < 9; i++) {
    const row = i < 5 ? 0 : 1;
    parts.push({ shape: rod(0.5, 0.5, 1.15, 10), color: row ? '#e9b84e' : '#d8a23e', at: [-2.9 + (i - row * 5) * 1.1 + row * 0.55, 0.68 + row * 0.82, -0.75], turn: [Math.PI / 2, 0, 0] });
  }
  for (let i = 0; i < 4; i++) parts.push({ shape: slab(0.75, 0.42, 0.5), color: '#efe2c0', top: '#fff6dc', at: [1.6 + (i % 2) * 0.85, 0.42 + Math.floor(i / 2) * 0.42, 1.1] });
  return build(parts);
}

/** A stall with a striped awning and fruit in crates. */
export function stall(stripes: readonly [string, string], fruit: readonly string[]): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const x of [-1.2, 1.2]) {
    parts.push({ shape: slab(0.09, 2.5, 0.09), color: WOOD.middle, at: [x, 1.25, -0.7] }, { shape: slab(0.09, 2.15, 0.09), color: WOOD.middle, at: [x, 1.07, 0.75] });
  }
  parts.push({ shape: slab(2.6, 0.85, 1.05), color: WOOD.middle, top: WOOD.light, at: [0, 0.43, 0.1] });
  parts.push({ shape: slab(2.7, 0.09, 1.2), color: '#e9d8b4', at: [0, 0.88, 0.1] });
  const strips = 8;
  for (let i = 0; i < strips; i++) {
    const x = -1.4 + (i + 0.5) * (2.8 / strips);
    parts.push({ shape: slab(2.8 / strips, 0.06, 2.1), color: stripes[i % 2]!, at: [x, 2.38, 0.2], turn: [0.17, 0, 0] });
    parts.push({ shape: slab(2.8 / strips, 0.24, 0.05), color: stripes[i % 2]!, at: [x, 2.09, 1.24] });
  }
  fruit.forEach((color, i) => {
    const x = -0.95 + i * (1.9 / Math.max(fruit.length - 1, 1));
    parts.push({ shape: slab(0.56, 0.2, 0.62), color: '#b98d5b', at: [x, 1.02, 0.22], turn: [0.16, 0, 0] });
    for (let k = 0; k < 6; k++) {
      parts.push({ shape: new THREE.IcosahedronGeometry(0.115, 1), color, at: [x - 0.16 + (k % 3) * 0.16, 1.17 + (k > 2 ? 0.05 : 0), 0.36 - Math.floor(k / 3) * 0.23] });
    }
  });
  return build(parts);
}
