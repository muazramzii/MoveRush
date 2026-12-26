import * as THREE from 'three';
import { ball, box, build, rod, slab, type Part } from '../../shapes';
import { Sheet, type Point } from './sheet';

/** A line that hangs between two houses, and the height of it at a place. */
const hang = (half: number, high: number, sag: number) => (x: number) => high - sag * (1 - (x / half) ** 2);

function rope(half: number, high: number, sag: number): Part {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-half, high, 0), new THREE.Vector3(0, high - sag * 2, 0), new THREE.Vector3(half, high, 0));
  return { shape: new THREE.TubeGeometry(curve, 14, 0.018, 4), color: '#4a4f66' };
}

/** Small flags across the street, higher than anybody jumps. */
export function pennants(colors: readonly string[], half = 6): THREE.BufferGeometry {
  const at = hang(half, 7.6, 1.2);
  const parts: Part[] = [rope(half, 7.6, 1.2)];
  const flag = new THREE.Shape([new THREE.Vector2(-0.26, 0), new THREE.Vector2(0.26, 0), new THREE.Vector2(0, -0.62)]);
  const count = 15;
  for (let i = 0; i < count; i++) {
    const x = -half + ((i + 1) * half * 2) / (count + 1);
    parts.push({ shape: new THREE.ExtrudeGeometry(flag, { depth: 0.02, bevelEnabled: false }), color: colors[i % colors.length]!, at: [x, at(x), 0] });
  }
  return build(parts);
}

/** Open umbrellas that hang over the street as a roof of colours. */
export function umbrellas(colors: readonly string[], half = 6): THREE.BufferGeometry {
  const at = hang(half, 7.9, 0.9);
  const parts: Part[] = [rope(half, 7.9, 0.9)];
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 1.75;
    const y = at(x) - 0.5;
    const z = i % 2 === 0 ? 0.5 : -0.5;
    parts.push({ shape: new THREE.ConeGeometry(0.86, 0.42, 8), color: colors[i % colors.length]!, top: '#fff6e0', at: [x, y, z] });
    parts.push({ shape: rod(0.018, 0.018, 0.9, 5), color: '#6b5a48', at: [x, y - 0.4, z] }, { shape: rod(0.02, 0.02, 0.62, 4), color: '#4a4f66', at: [x, y + 0.36, z / 2], turn: [z > 0 ? 0.9 : -0.9, 0, 0] });
  }
  return build(parts);
}

const wheel = (radius: number, at: readonly [number, number, number]): Part[] => [
  { shape: new THREE.TorusGeometry(radius, 0.035, 6, 20).rotateY(Math.PI / 2), color: '#2f343d', at },
  { shape: rod(0.05, 0.05, 0.12, 8), color: '#d9dde2', at, turn: [0, 0, Math.PI / 2] },
  ...[0, 1, 2].map((i): Part => ({ shape: slab(0.015, radius * 1.9, 0.015), color: '#c3c9d2', at, turn: [(i * Math.PI) / 3, 0, 0] }))
];

/** A parked cycle with a seat for two under a hood. Nobody sits on it. */
export function trishaw(body: string, hood: string, trim: string): THREE.BufferGeometry {
  const parts: Part[] = [
    ...wheel(0.4, [-0.56, 0.4, 0.75]),
    ...wheel(0.4, [0.56, 0.4, 0.75]),
    ...wheel(0.4, [0, 0.4, -1.15]),
    { shape: box(0.92, 0.3, 0.9, 0.08), color: body, at: [0, 0.6, 0.7] },
    { shape: box(0.9, 0.62, 0.14, 0.06), color: body, at: [0, 0.98, 0.26], turn: [-0.15, 0, 0] },
    { shape: box(0.8, 0.14, 0.62, 0.05), color: trim, at: [0, 0.8, 0.68] },
    { shape: slab(0.7, 0.05, 0.5), color: '#8a6544', at: [0, 0.34, 1.32] },
    { shape: slab(0.06, 0.06, 1.3), color: trim, at: [0, 0.62, -0.4], turn: [0.12, 0, 0] },
    { shape: slab(0.05, 0.6, 0.05), color: trim, at: [0, 0.82, -0.85], turn: [0.2, 0, 0] },
    { shape: box(0.24, 0.08, 0.34, 0.03), color: '#33343b', at: [0, 1.12, -0.95] },
    { shape: slab(0.62, 0.04, 0.04), color: '#33343b', at: [0, 1.16, -0.12] },
    { shape: slab(0.04, 0.5, 0.04), color: trim, at: [0, 0.92, -0.08] }
  ];
  for (let i = 0; i < 5; i++) {
    const angle = 0.2 + i * 0.36;
    parts.push({ shape: slab(1.02, 0.05, 0.36), color: i % 2 === 0 ? hood : trim, at: [0, 1.22 + Math.sin(angle) * 0.62, 0.72 - Math.cos(angle) * 0.62], turn: [angle - Math.PI / 2, 0, 0] });
  }
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) parts.push({ shape: ball(0.09, 7), color: i % 2 === 0 ? '#ffd471' : '#ff8fa0', at: [side * 0.5, 0.92, 0.5 + i * 0.22] });
  return build(parts);
}

/** A closed kitchen on wheels with a big pot and a cloth roof. */
export function foodCart(body: string, cloth: readonly [string, string]): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: box(1.9, 0.72, 0.9, 0.06), color: body, at: [0, 0.78, 0] },
    { shape: slab(2.05, 0.07, 1.04), color: '#dfe6e6', at: [0, 1.17, 0] },
    { shape: rod(0.3, 0.26, 0.36, 14), color: '#c3cccf', at: [-0.5, 1.38, 0] },
    { shape: rod(0.32, 0.32, 0.05, 14), color: '#8b989c', at: [-0.5, 1.57, 0] },
    { shape: slab(0.86, 0.5, 0.6), color: '#fff3d0', at: [0.45, 1.45, 0] },
    { shape: slab(0.92, 0.05, 0.66), color: body, at: [0.45, 1.72, 0] },
    ...[-0.6, 0.6].map((x): Part => ({ shape: rod(0.3, 0.3, 0.08, 16), color: '#33343b', at: [x, 0.3, 0.48], turn: [Math.PI / 2, 0, 0] })),
    ...[-0.92, 0.92].map((x): Part => ({ shape: rod(0.03, 0.03, 1.5, 6), color: '#8b989c', at: [x, 1.9, -0.4] }))
  ];
  for (let i = 0; i < 3; i++) parts.push({ shape: slab(0.36, 0.36, 0.03), color: cloth[i % 2]!, at: [-0.58 + i * 0.58, 0.8, 0.46], turn: [0, 0, Math.PI / 4] });
  for (let i = 0; i < 8; i++) parts.push({ shape: slab(0.3, 0.05, 1.5), color: cloth[i % 2]!, at: [(i - 3.5) * 0.3, 2.62, 0.1], turn: [0.2, 0, 0] });
  return build(parts);
}

/** A round table with stools, ready for guests. */
export function cafeTable(top: string, stool: string): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: rod(0.52, 0.5, 0.07, 20), color: top, at: [0, 0.78, 0] },
    { shape: rod(0.06, 0.1, 0.74, 8), color: '#4a4f5e', at: [0, 0.4, 0] },
    { shape: rod(0.28, 0.32, 0.05, 14), color: '#4a4f5e', at: [0, 0.03, 0] },
    { shape: rod(0.08, 0.06, 0.12, 10), color: '#fff6e0', at: [0.16, 0.87, 0.1] },
    { shape: rod(0.08, 0.06, 0.12, 10), color: '#ffd471', at: [-0.18, 0.87, -0.06] }
  ];
  for (let i = 0; i < 4; i++) {
    const [x, z] = [Math.cos(0.6 + (i * Math.PI) / 2) * 0.86, Math.sin(0.6 + (i * Math.PI) / 2) * 0.86];
    parts.push({ shape: rod(0.2, 0.2, 0.06, 14), color: stool, at: [x, 0.5, z] }, { shape: rod(0.05, 0.16, 0.47, 8), color: '#4a4f5e', at: [x, 0.24, z] });
  }
  return build(parts);
}

/** A slender tower with four clocks. No such tower stands anywhere. */
export function clockTower(wall: string, trim: string, roof: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  let base = 0;
  for (const [wide, high] of [[4, 0.7], [3, 4], [2.6, 3], [2.8, 2.4]] as const) {
    parts.push({ shape: slab(wide, high, wide), color: wide === 4 ? trim : wall, at: [0, base + high / 2, 0] }, { shape: box(wide + 0.36, 0.26, wide + 0.36, 0.05), color: trim, at: [0, base + high, 0] });
    base += high;
  }
  parts.push({ shape: new THREE.SphereGeometry(1.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), color: roof, at: [0, base + 0.1, 0] }, { shape: rod(0.03, 0.16, 1.2, 8), color: '#ffd471', at: [0, base + 1.9, 0] });
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const face = (out: number, y: number, shape: THREE.BufferGeometry, color: string, tilt = 0): Part => ({ shape: shape.rotateZ(tilt).rotateY(angle), color, at: [sin * out, y, cos * out] });
    const disc = (radius: number, thick: number) => rod(radius, radius, thick, 22).rotateX(Math.PI / 2);
    parts.push(face(1.42, 8.9, disc(0.86, 0.1), trim), face(1.46, 8.9, disc(0.72, 0.1), '#fffaf0'));
    parts.push(face(1.53, 9.12, slab(0.09, 0.5, 0.03), '#33343b'), face(1.53, 8.98, slab(0.08, 0.4, 0.03), '#33343b', -1.1));
    parts.push(face(1.5, 2.2, slab(1.1, 2.2, 0.12), trim), face(1.53, 2.1, slab(0.84, 1.9, 0.12), roof), face(1.5, 3.3, disc(0.55, 0.12), trim));
    parts.push(face(1.3, 6.2, slab(0.8, 1.6, 0.12), trim), face(1.33, 6.2, slab(0.56, 1.36, 0.12), '#5f7fa6'));
    parts.push({ shape: rod(0.05, 0.24, 0.9, 8), color: '#ffd471', at: [Math.sin(angle + 0.785) * 1.8, base + 0.5, Math.cos(angle + 0.785) * 1.8] });
  }
  return build(parts);
}

/** Six metres of open arches with a flat roof. It stands along the way. */
export function arcade(wall: string, trim: string, roof: string): THREE.BufferGeometry {
  const outline = new THREE.Shape(([[-3, 0], [-3, 4.6], [3, 4.6], [3, 0], [2.45, 0], [2.45, 2.1]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  outline.absarc(0, 2.1, 2.45, 0, Math.PI, false);
  outline.lineTo(-2.45, 0);
  const parts: Part[] = [
    { shape: new THREE.ExtrudeGeometry(outline, { depth: 0.5, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.25).rotateY(Math.PI / 2), color: wall },
    { shape: slab(0.8, 0.22, 6), color: trim, at: [0, 4.7, 0] },
    { shape: slab(0.62, 0.16, 6), color: trim, at: [0, 3.95 + 0.72, 0] },
    { shape: slab(0.34, 0.5, 6), color: roof, at: [0, 5.05, 0] },
    { shape: slab(0.46, 0.1, 6), color: trim, at: [0, 5.34, 0] }
  ];
  for (const z of [-2.72, 2.72]) parts.push({ shape: slab(0.72, 0.4, 0.62), color: trim, at: [0, 0.2, z] }, { shape: slab(0.66, 0.18, 0.6), color: trim, at: [0, 2.1, z] });
  parts.push({ shape: rod(0.3, 0.3, 0.6, 16), color: '#ffd471', at: [0, 3.95 + 0.42, 2.99], turn: [0, 0, Math.PI / 2], scale: [1, 1, 1] });
  return build(parts);
}

/** A long bridge far out over the water: two towers with cables. Its outline is invented. */
export function seaBridge(sheet: Sheet, { from, to, far, height, color, haze }: { from: number; to: number; far: number; height: number; color: string; haze: string }): void {
  const place = (share: number, y: number, near = 0): Point => {
    const angle = from + (to - from) * share;
    return [Math.sin(angle) * (far - near), y, -Math.cos(angle) * (far - near)];
  };
  const bar = (a: number, b: number, low: number, high: number, near = 0) => sheet.quad([place(a, high, near), place(b, high, near), place(b, low, near), place(a, low, near)], color, low < 1 ? haze : color);
  const steps = 14;
  const deck = (share: number) => height * (0.2 + 0.1 * Math.sin(share * Math.PI));
  for (let i = 0; i < steps; i++) {
    const [a, b] = [i / steps, (i + 1) / steps];
    sheet.quad([place(a, deck(a) + 0.9), place(b, deck(b) + 0.9), place(b, deck(b)), place(a, deck(a))], color, color);
    bar(a - 0.004, a + 0.004, 0, deck(a));
  }
  for (const at of [0.36, 0.64]) {
    bar(at - 0.007, at + 0.007, 0, height, 0.5);
    for (let i = 1; i <= 5; i++) {
      for (const side of [-1, 1]) {
        const end = at + side * i * 0.026;
        sheet.quad([place(at, height * (1 - i * 0.02), 0.3), place(at + side * 0.002, height * (1 - i * 0.02) - 0.3, 0.3), place(end, deck(end) + 0.7, 0.3), place(end - side * 0.002, deck(end) + 1, 0.3)], color, color);
      }
    }
  }
}
