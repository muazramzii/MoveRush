import * as THREE from 'three';
import { ball, box, build, rod, slab, type Part } from '../../shapes';

export interface BoatColors {
  readonly hull: string;
  readonly band: string;
  readonly inside: string;
  readonly cabin: string;
}

/** A hull that rises at both ends: a line of ribs with planks between them. */
function hull(long: number, wide: number, high: number, bow: number, colors: BoatColors): Part[] {
  const steps = 16;
  const places: number[] = [];
  const paints: number[] = [];
  const [low, band, inside] = [new THREE.Color(colors.hull), new THREE.Color(colors.band), new THREE.Color(colors.inside)];
  const rib = (i: number) => {
    const t = (i / steps) * 2 - 1;
    const half = (wide / 2) * Math.sqrt(Math.max(0.0004, 1 - Math.abs(t) ** 2.6));
    const rim = high + bow * Math.abs(t) ** 3;
    return { z: (t * long) / 2, half, rim, keel: bow * 0.7 * Math.abs(t) ** 4 };
  };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: THREE.Color) => {
    for (const corner of [a, b, c, a, c, d]) {
      places.push(corner.x, corner.y, corner.z);
      paints.push(color.r, color.g, color.b);
    }
  };
  const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < steps; i++) {
    const [a, b] = [rib(i), rib(i + 1)];
    for (const side of [-1, 1]) {
      const wall = (from: number, to: number, inner: number, outer: number, color: THREE.Color) => {
        const corner = (rib_: typeof a, share: number, reach: number) => at(side * rib_.half * reach, rib_.keel + (rib_.rim - rib_.keel) * share, rib_.z);
        const corners = [corner(a, from, inner), corner(b, from, inner), corner(b, to, outer), corner(a, to, outer)] as const;
        if (side < 0) quad(corners[0], corners[1], corners[2], corners[3], color);
        else quad(corners[3], corners[2], corners[1], corners[0], color);
      };
      wall(0, 0.62, 0.35, 0.9, low);
      wall(0.62, 1, 0.9, 1, band);
    }
    const keel = (rib_: typeof a, side: number) => at(side * rib_.half * 0.35, rib_.keel, rib_.z);
    quad(keel(a, 1), keel(b, 1), keel(b, -1), keel(a, -1), low);
    const deck = (rib_: typeof a, side: number) => at(side * rib_.half * 0.93, rib_.rim - 0.16, rib_.z);
    quad(deck(a, -1), deck(b, -1), deck(b, 1), deck(a, 1), inside);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(paints, 3));
  shape.computeVertexNormals();
  return [{ shape, color: '#fff' }];
}

/** A wooden fishing boat with a small wheelhouse. */
export function fishingBoat(colors: BoatColors): THREE.BufferGeometry {
  const parts: Part[] = [
    ...hull(7.4, 2.2, 0.95, 1.1, colors),
    { shape: box(1.3, 1.3, 1.7, 0.08), color: colors.cabin, at: [0, 1.4, 1.1] },
    { shape: slab(1.34, 0.42, 1.4), color: '#2f5566', at: [0, 1.62, 1.1] },
    { shape: box(1.7, 0.12, 2.2, 0.05), color: colors.band, at: [0, 2.1, 1.1] },
    { shape: rod(0.05, 0.08, 3.6, 7), color: '#e8d6b0', at: [0, 2.5, -0.7] },
    { shape: rod(0.03, 0.05, 2.6, 6), color: '#e8d6b0', at: [0, 2.6, -1.6], turn: [-0.8, 0, 0] },
    { shape: slab(0.02, 0.36, 0.6), color: colors.band, at: [0, 4.05, -0.38] }
  ];
  for (let i = 0; i < 4; i++) parts.push({ shape: ball(0.16, 8), color: i % 2 === 0 ? '#ff8a5b' : '#fff1d6', at: [i % 2 === 0 ? 0.5 : -0.5, 0.95, -1.4 - (i >> 1) * 0.5] });
  return build(parts);
}

/** A slim boat for a river, with a roof of palm leaves. */
export function riverBoat(colors: BoatColors, hasRoof = true): THREE.BufferGeometry {
  const parts: Part[] = [...hull(8.6, 1.35, 0.55, 0.7, colors)];
  for (const z of [-2.2, -0.9, 0.4, 1.7]) parts.push({ shape: slab(1.05, 0.08, 0.3), color: colors.cabin, at: [0, 0.52, z] });
  if (hasRoof) {
    for (const x of [-0.5, 0.5]) for (const z of [-1.5, 1.5]) parts.push({ shape: rod(0.03, 0.03, 1.3, 5), color: colors.cabin, at: [x, 1.05, z] });
    parts.push({ shape: rod(0.78, 0.78, 3.7, 14).rotateX(Math.PI / 2), color: '#c79c56', at: [0, 1.5, 0], scale: [1, 0.5, 1] });
  }
  return build(parts);
}

/** Nets hung up to dry, and floats. */
export function dryingNets(net: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const z of [-2, 0, 2]) parts.push({ shape: rod(0.05, 0.07, 2, 6), color: '#8a6544', at: [0, 1, z] });
  parts.push({ shape: slab(0.07, 0.07, 4.2), color: '#a67c52', at: [0, 1.95, 0] });
  for (const z of [-1, 1]) {
    for (let i = 0; i < 9; i++) parts.push({ shape: slab(0.02, 1.3 - Math.abs(i - 4) * 0.05, 0.025), color: net, at: [0.02, 1.27, z - 0.88 + i * 0.22] });
    for (let i = 0; i < 6; i++) parts.push({ shape: slab(0.02, 0.025, 1.76), color: net, at: [0.02, 1.86 - i * 0.24, z] });
  }
  for (let i = 0; i < 7; i++) parts.push({ shape: ball(0.13, 8), color: i % 2 === 0 ? '#ff8a5b' : '#fff1d6', at: [0.08, 0.66 - (i % 3) * 0.05, -1.8 + i * 0.6] });
  return build(parts);
}

/** A jetty on poles, six metres long. */
export const jetty = (wood: string, dark: string): THREE.BufferGeometry =>
  build([
    ...Array.from({ length: 12 }, (_, i): Part => ({ shape: slab(1.9, 0.09, 0.46), color: i % 3 === 0 ? dark : wood, at: [0, 0.86, -2.75 + i * 0.5] })),
    ...[-1, 1].flatMap((side): Part[] => [
      { shape: slab(0.12, 0.18, 6), color: dark, at: [side * 0.8, 0.74, 0] },
      ...[-2.4, 0, 2.4].map((z): Part => ({ shape: rod(0.1, 0.12, 3.6, 8), color: dark, at: [side * 0.92, -0.3, z] }))
    ])
  ]);

/** A ferry with two decks for the harbour far away. */
export const ferry = (body: string, band: string): THREE.BufferGeometry =>
  build([
    { shape: box(16, 1.6, 5, 0.5), color: band, at: [0, 0.8, 0] },
    { shape: box(14.6, 1.5, 4.5, 0.2), color: body, at: [0, 2.3, 0] },
    { shape: slab(13, 0.7, 4.56), color: '#2f5566', at: [0, 2.4, 0] },
    { shape: box(14, 0.2, 4.8, 0.08), color: band, at: [0, 3.15, 0] },
    { shape: box(11, 1.3, 4, 0.2), color: body, at: [0, 3.8, 0] },
    { shape: slab(9.8, 0.6, 4.06), color: '#2f5566', at: [0, 3.9, 0] },
    { shape: box(11.6, 0.2, 4.4, 0.08), color: '#fff6e0', at: [0, 4.55, 0] },
    { shape: rod(0.5, 0.6, 1.8, 14), color: band, at: [2, 5.4, 0] },
    { shape: rod(0.52, 0.52, 0.3, 14), color: '#fff6e0', at: [2, 5.8, 0] }
  ]);
