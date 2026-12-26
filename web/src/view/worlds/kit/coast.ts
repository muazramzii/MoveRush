import * as THREE from 'three';
import { randomFrom } from '../../random';
import { ball, box, build, rod, slab, type Part } from '../../shapes';
import { Sheet, type Point } from './sheet';

/** Long narrow leaves on roots like stilts, as they grow at every beach. */
export function pandan(seed = 5): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const sheet = new Sheet();
  const parts: Part[] = [];
  for (const [x, z, high, size] of [[0, 0, 1.15, 1], [0.75, 0.35, 0.8, 0.8], [-0.5, 0.6, 0.6, 0.72]] as const) {
    parts.push({ shape: rod(0.08, 0.11, high, 7), color: '#8a7458', at: [x, high / 2, z] });
    for (let i = 0; i < 4; i++) parts.push({ shape: rod(0.025, 0.035, 0.75, 5), color: '#a08a68', at: [x + Math.cos(i * 1.6) * 0.17, 0.3, z + Math.sin(i * 1.6) * 0.17], turn: [Math.sin(i * 1.6) * 0.5, 0, -Math.cos(i * 1.6) * 0.5] });
    for (let i = 0; i < 17; i++) {
      const angle = i * 2.4 + next() * 0.3;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const long = (0.95 + next() * 0.45) * size;
      const rise = (0.25 + (i / 17) * 0.95) * size;
      const at = (share: number, side: number): Point => [x + cos * long * share - sin * side, high + rise * share * 1.5 - 1.1 * size * share * share, z + sin * long * share + cos * side];
      const lean: Point = [cos * 0.2, 0.9, sin * 0.2];
      sheet.quad([at(0, -0.05), at(0, 0.05), at(0.5, 0.055), at(0.5, -0.055)], '#2f6b45', '#5b9a52', lean);
      sheet.triangle([at(0.5, -0.055), at(0.5, 0.055), at(1, 0)], ['#5b9a52', '#5b9a52', '#c6d977'], lean);
    }
  }
  return build([...parts, { shape: sheet.build(), color: '#fff' }]);
}

/** Round rocks that the sea has washed. */
export function boulders(color: string, shade: string, seed = 3): THREE.BufferGeometry {
  const next = randomFrom(seed);
  return build(
    ([[0, 0, 1.25], [1.5, 0.5, 0.85], [-1.3, 0.7, 0.75], [0.6, 1.4, 0.6], [-0.4, -1.1, 0.62]] as const).map(([x, z, size]): Part => ({
      shape: new THREE.IcosahedronGeometry(size, 2),
      color: shade,
      top: color,
      at: [x, size * 0.38, z],
      turn: [next() * 3, next() * 3, 0],
      scale: [1.2, 0.8, 1]
    }))
  );
}

/** A small light tower at the end of the land. */
export function beacon(wall: string, band: string): THREE.BufferGeometry {
  const parts: Part[] = [{ shape: rod(1.9, 2.2, 0.8, 16), color: '#d9c4a0', at: [0, 0.4, 0] }];
  for (let i = 0; i < 6; i++) parts.push({ shape: rod(1.35 - i * 0.1, 1.45 - i * 0.1, 1.5, 16), color: i % 2 === 0 ? wall : band, at: [0, 1.5 + i * 1.5, 0] });
  parts.push(
    { shape: rod(1.35, 1.1, 0.3, 16), color: band, at: [0, 9.9, 0] },
    { shape: rod(0.62, 0.62, 1.3, 12), color: '#fff1b8', at: [0, 10.7, 0] },
    { shape: new THREE.ConeGeometry(0.95, 0.9, 16), color: band, at: [0, 11.8, 0] },
    { shape: slab(0.9, 1.7, 0.2), color: band, at: [0, 1.6, 1.42], turn: [-0.05, 0, 0] }
  );
  for (let i = 0; i < 10; i++) parts.push({ shape: slab(0.05, 0.6, 0.05), color: wall, at: [Math.cos(i * 0.628) * 1.25, 10.3, Math.sin(i * 0.628) * 1.25] });
  return build(parts);
}

/** A sunshade with a mat below it. */
export function sunshade(colors: readonly [string, string]): THREE.BufferGeometry {
  const parts: Part[] = [
    { shape: rod(0.04, 0.05, 2.5, 7), color: '#f3e4c8', at: [0, 1.25, 0], turn: [0.1, 0, 0] },
    { shape: box(0.9, 0.06, 2, 0.02), color: colors[0], at: [0.95, 0.06, 0.2], turn: [0, 0.2, 0] },
    { shape: slab(0.92, 0.07, 0.24), color: colors[1], at: [0.95, 0.06, 0.4], turn: [0, 0.2, 0] }
  ];
  for (let i = 0; i < 8; i++) {
    const wedge = new THREE.ConeGeometry(1.55, 0.7, 3, 1, false, (i * Math.PI) / 4, Math.PI / 4);
    parts.push({ shape: wedge, color: colors[i % 2]!, at: [0, 2.55, -0.24], turn: [0.1, 0, 0] });
  }
  return build(parts);
}

/** A big paper kite high above the beach, with its line. The figure is invented. */
export function kite(main: string, second: string, tail: string): THREE.BufferGeometry {
  const wing = new THREE.Shape();
  wing.moveTo(-1.6, 0);
  wing.quadraticCurveTo(0, 1.3, 1.6, 0);
  wing.quadraticCurveTo(0, 0.45, -1.6, 0);
  const moon = new THREE.Shape();
  moon.moveTo(-0.9, -0.5);
  moon.quadraticCurveTo(0, 0.6, 0.9, -0.5);
  moon.quadraticCurveTo(0, -0.05, -0.9, -0.5);
  const flat = (shape: THREE.Shape, color: string, y: number, z: number, size: number): Part => ({ shape: new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false, curveSegments: 12 }), color, at: [0, y, z], scale: [size, size, 1] });
  const y = 13;
  const line = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, y, 0), new THREE.Vector3(0, y * 0.45, 2), new THREE.Vector3(0, 0, 9));
  const parts: Part[] = [
    flat(wing, main, y, 0, 1),
    flat(wing, second, y + 0.1, 0.05, 0.66),
    flat(moon, tail, y - 1.1, 0, 1),
    { shape: rod(0.03, 0.03, 2.4, 5), color: '#8a6544', at: [0, y - 0.5, 0.02] },
    { shape: ball(0.16, 8), color: second, at: [0, y + 0.55, 0.06] },
    { shape: new THREE.TubeGeometry(line, 12, 0.012, 3), color: '#f3efe2' }
  ];
  for (let i = 0; i < 5; i++) parts.push({ shape: slab(0.2 - i * 0.02, 0.24, 0.02), color: i % 2 === 0 ? main : second, at: [Math.sin(i) * 0.1, y - 1.8 - i * 0.42, 0] });
  return build(parts);
}

/** Metres after which the edge of the sea looks the same again. */
export const WAVE = 6;

/** White edges of small waves along six metres of beach. */
export function surf(): THREE.BufferGeometry {
  const sheet = new Sheet();
  for (const [out, wide, shift] of [[0, 0.5, 0], [1.6, 0.3, 2.1], [3.7, 0.22, 4]] as const) {
    const steps = 18;
    const edge = (z: number) => out + 0.34 * Math.sin(((z + shift) / WAVE) * Math.PI * 2) + 0.16 * Math.sin(((z + shift) / WAVE) * Math.PI * 4 + 1);
    const thick = (z: number) => wide * (0.62 + 0.38 * Math.sin(((z + shift) / WAVE) * Math.PI * 4));
    for (let i = 0; i < steps; i++) {
      const [a, b] = [-WAVE / 2 + (i * WAVE) / steps, -WAVE / 2 + ((i + 1) * WAVE) / steps];
      sheet.quad([[edge(a), 0.05, a], [edge(b), 0.05, b], [edge(b) + thick(b), 0.05, b], [edge(a) + thick(a), 0.05, a]], '#fffdf4', '#dff5ee');
    }
  }
  return sheet.build();
}

/** Sand lines below the waves, so that the surf has something to stand on. */
export const wetSand = (color: string): THREE.BufferGeometry => build([{ shape: slab(0.2, 0.02, WAVE), color, at: [-0.4, 0, 0] }]);
