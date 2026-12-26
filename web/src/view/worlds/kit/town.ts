import * as THREE from 'three';
import { ball, box, build, rod, slab, type Part } from '../../shapes';

/** A gate over the way with a round opening, much higher than anybody jumps. */
export function archway(stone: string, trim: string): THREE.BufferGeometry {
  const half = 5.6;
  const outline = new THREE.Shape(([[-half, 0], [-half, 8.2], [half, 8.2], [half, 0], [3.9, 0], [3.9, 2.6]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  outline.absarc(0, 2.6, 3.9, 0, Math.PI, false);
  outline.lineTo(-3.9, 0);
  const parts: Part[] = [
    { shape: new THREE.ExtrudeGeometry(outline, { depth: 1.4, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -0.7), color: stone },
    { shape: box(half * 2 + 0.7, 0.4, 1.9, 0.06), color: trim, at: [0, 8.3, 0] },
    { shape: box(half * 2 + 0.3, 0.2, 1.7, 0.04), color: trim, at: [0, 6.9, 0] },
    { shape: box(4.4, 1.2, 1.2, 0.06), color: stone, at: [0, 9, 0] },
    { shape: new THREE.ConeGeometry(3.4, 1.3, 4).rotateY(Math.PI / 4), color: '#b45a40', at: [0, 10.2, 0], scale: [1, 1, 0.4] }
  ];
  for (const side of [-1, 1]) {
    parts.push({ shape: box(2, 0.6, 1.8, 0.05), color: trim, at: [side * 4.75, 0.3, 0] });
    parts.push({ shape: rod(0.16, 0.42, 1.2, 10), color: trim, at: [side * 5.1, 9.1, 0] });
    parts.push({ shape: ball(0.22, 10), color: '#f2cf72', at: [side * 5.1, 9.85, 0] });
    parts.push({ shape: rod(0.62, 0.62, 1.5, 20), color: trim, at: [side * 4.7, 5.75, 0], turn: [Math.PI / 2, 0, 0] });
    parts.push({ shape: rod(0.46, 0.46, 1.56, 20), color: '#f2cf72', at: [side * 4.7, 5.75, 0], turn: [Math.PI / 2, 0, 0] });
    parts.push({ shape: box(0.9, 2.2, 1.5, 0.04), color: '#f0d2b0', at: [side * 4.75, 2.1, 0] });
  }
  for (let i = 0; i <= 12; i++) {
    const angle = (i / 12) * Math.PI;
    parts.push({ shape: slab(0.62, 0.36, 1.5), color: i % 2 === 0 ? trim : '#fff6e2', at: [Math.cos(angle) * 4.1, 2.6 + Math.sin(angle) * 4.1, 0], turn: [0, 0, angle] });
  }
  return build(parts);
}

/** A small tram with open windows, of a line that never existed. */
export function tram(body: string, trim: string, glass: string): THREE.BufferGeometry {
  const long = 8.4;
  const parts: Part[] = [
    { shape: box(2.1, 1.2, long, 0.14), color: body, at: [0, 1.25, 0] },
    { shape: box(2.16, 0.16, long + 0.04, 0.05), color: trim, at: [0, 1.5, 0] },
    { shape: slab(1.96, 0.9, long - 0.3), color: glass, at: [0, 2.25, 0] },
    { shape: box(2.3, 0.2, long + 0.3, 0.08), color: trim, at: [0, 2.8, 0] },
    { shape: box(1.5, 0.3, long - 1.6, 0.1), color: body, at: [0, 3, 0] },
    { shape: slab(1.6, 0.4, long - 2), color: '#2b3336', at: [0, 0.55, 0] },
    { shape: slab(0.06, 1, 0.06), color: '#4a4f52', at: [0, 3.5, 0.3], turn: [0.7, 0, 0] }
  ];
  for (let i = 0; i <= 7; i++) parts.push({ shape: slab(2.06, 0.94, 0.16), color: trim, at: [0, 2.25, -long / 2 + 0.2 + (i * (long - 0.4)) / 7] });
  for (const z of [-1, 1]) {
    parts.push({ shape: rod(0.15, 0.15, 0.08, 14), color: '#fff1b8', at: [0, 1.15, z * (long / 2 + 0.03)], turn: [Math.PI / 2, 0, 0] });
    for (const x of [-0.62, 0.62]) parts.push({ shape: rod(0.34, 0.34, 0.12, 14), color: '#3b4447', at: [x, 0.6, z * 2.4], turn: [0, 0, Math.PI / 2] });
  }
  return build(parts);
}

/** A round mill at the river. Its sails stand still. */
export function windmill(wall: string, roof: string): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: rod(1.7, 2.5, 7, 12), color: wall, at: [0, 3.5, 0] },
    { shape: rod(1.85, 1.85, 0.3, 12), color: roof, at: [0, 7, 0] },
    { shape: new THREE.ConeGeometry(1.95, 1.9, 12), color: roof, at: [0, 8.1, 0] },
    { shape: slab(1.2, 2, 0.3), color: roof, at: [0, 1, 2.3], turn: [-0.11, 0, 0] },
    { shape: slab(0.8, 0.9, 0.3), color: '#ffe2a4', at: [0, 4.5, 2.0], turn: [-0.11, 0, 0] },
    { shape: rod(0.18, 0.18, 0.9, 10), color: '#5b4030', at: [0, 6.6, 2.1], turn: [Math.PI / 2, 0, 0] }
  ];
  for (let i = 0; i < 4; i++) {
    const angle = 0.5 + (i * Math.PI) / 2;
    const at = (out: number, across: number): readonly [number, number, number] => [Math.cos(angle) * out - Math.sin(angle) * across, 6.6 + Math.sin(angle) * out + Math.cos(angle) * across, 2.55];
    parts.push({ shape: slab(4.2, 0.12, 0.1), color: '#5b4030', at: at(2.1, 0), turn: [0, 0, angle] });
    parts.push({ shape: slab(3, 0.8, 0.05), color: '#fff6e2', at: at(2.6, 0.45), turn: [0, 0, angle] });
    for (const out of [1.5, 2.2, 2.9, 3.6]) parts.push({ shape: slab(0.06, 0.84, 0.08), color: '#a67c52', at: at(out, 0.45), turn: [0, 0, angle] });
  }
  return build(parts);
}

/** A round basin with a column in its middle. */
export const fountain = (stone: string, water: string): THREE.BufferGeometry =>
  build([
    { shape: rod(2.1, 2.2, 0.6, 24), color: '#d9bd98', top: stone, at: [0, 0.3, 0] },
    { shape: rod(1.85, 1.85, 0.06, 24), color: water, at: [0, 0.6, 0] },
    { shape: rod(0.22, 0.34, 1.7, 12), color: stone, at: [0, 1.2, 0] },
    { shape: rod(0.95, 0.35, 0.32, 18), color: stone, at: [0, 1.75, 0] },
    { shape: rod(0.82, 0.82, 0.05, 18), color: water, at: [0, 1.92, 0] },
    { shape: ball(0.24, 12), color: '#f2cf72', at: [0, 2.25, 0] },
    ...Array.from({ length: 10 }, (_, i): Part => ({ shape: slab(0.05, 1.1, 0.05), color: '#e6f7f5', at: [Math.cos((i * Math.PI) / 5) * 0.98, 1.25, Math.sin((i * Math.PI) / 5) * 0.98] }))
  ]);

/** A wall with an invented picture. It looks along z. */
export function mural(kind: 'sun' | 'leaves' | 'kite', wall: string, colors: readonly [string, string, string, string]): THREE.BufferGeometry {
  const [first, second, third, fourth] = colors;
  const flat = (shape: THREE.Shape, color: string, x: number, y: number, layer: number, turn = 0, size = 1): Part => ({ shape: new THREE.ShapeGeometry(shape, 14), color, at: [x, y, 0.21 + layer * 0.012], turn: [0, 0, turn], scale: [size, size, 1] });
  const circle = (radius: number) => new THREE.Shape().absarc(0, 0, radius, 0, Math.PI * 2, false);
  const leaf = new THREE.Shape();
  leaf.moveTo(0, 0);
  leaf.quadraticCurveTo(0.75, 0.9, 0, 2.3);
  leaf.quadraticCurveTo(-0.75, 0.9, 0, 0);
  const parts: Part[] = [
    { shape: slab(6.4, 4.4, 0.4), color: wall, at: [0, 2.2, 0] },
    { shape: slab(6.6, 0.2, 0.6), color: '#fff6e0', at: [0, 4.45, 0] }
  ];
  if (kind === 'sun') {
    parts.push(flat(circle(1.35), first, 0.7, 2.6, 0), flat(circle(0.95), second, 0.7, 2.6, 1));
    for (let i = 0; i < 3; i++) {
      const wave = new THREE.Shape();
      wave.moveTo(-3.1, -1);
      wave.lineTo(-3.1, 0);
      for (let k = 0; k < 4; k++) wave.quadraticCurveTo(-3.1 + (k + 0.5) * 1.55, k % 2 === 0 ? 0.6 : -0.6, -3.1 + (k + 1) * 1.55, 0);
      wave.lineTo(3.1, -1);
      parts.push(flat(wave, [third, fourth, third][i]!, 0, 1.7 - i * 0.42, 2 + i));
    }
  } else if (kind === 'leaves') {
    for (let i = 0; i < 9; i++) parts.push(flat(leaf, [first, second, third][i % 3]!, -2.5 + i * 0.62, 0.35, i, (i - 4) * -0.17, 1 + (i % 2) * 0.35));
    parts.push(flat(circle(0.42), fourth, -1.7, 3.35, 10), flat(circle(0.26), fourth, 1.9, 3.5, 10));
  } else {
    const wing = new THREE.Shape();
    wing.moveTo(-1.7, 0);
    wing.quadraticCurveTo(0, 1.25, 1.7, 0);
    wing.quadraticCurveTo(0, 0.42, -1.7, 0);
    const tail = new THREE.Shape();
    tail.moveTo(-0.95, -0.55);
    tail.quadraticCurveTo(0, 0.55, 0.95, -0.55);
    tail.quadraticCurveTo(0, -0.1, -0.95, -0.55);
    parts.push(flat(wing, first, 0.3, 2.55, 0, 0.25, 1.15), flat(wing, second, 0.32, 2.62, 1, 0.25, 0.8), flat(tail, third, 0.72, 1.35, 2, 0.25, 1.1), flat(circle(0.24), fourth, 0.45, 2.1, 3));
    for (let i = 0; i < 4; i++) parts.push(flat(circle(0.32 + (i % 2) * 0.14), fourth, -2.5 + i * 0.4, 3.6 - (i % 2) * 0.12, 1));
  }
  return build(parts);
}
