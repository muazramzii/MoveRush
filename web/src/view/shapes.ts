import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** One coloured part of a model. Parts are merged, so that a whole model costs one draw call. */
export interface Part {
  readonly shape: THREE.BufferGeometry;
  readonly color: THREE.ColorRepresentation;
  /** Colour at the upper end of the shape, before it is turned. The colour flows from one to the other. */
  readonly top?: THREE.ColorRepresentation;
  readonly at?: readonly [number, number, number];
  readonly turn?: readonly [number, number, number];
  readonly scale?: readonly [number, number, number];
}

const helper = new THREE.Object3D();

export function paint(shape: THREE.BufferGeometry, color: THREE.ColorRepresentation, top = color): THREE.BufferGeometry {
  const [low, high] = [new THREE.Color(color), new THREE.Color(top)];
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  const mixed = new THREE.Color();
  for (let i = 0; i < place.count; i++) {
    mixed.copy(low).lerp(high, (place.getY(i) - min.y) / Math.max(max.y - min.y, 0.0001));
    colors.set([mixed.r, mixed.g, mixed.b], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

/** Joins the parts into one shape with its colours in the vertices. The parts are used up. */
export function build(parts: readonly Part[]): THREE.BufferGeometry {
  const pieces = parts.map(({ shape, color, top, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] }) => {
    helper.position.set(...at);
    helper.rotation.set(...turn);
    helper.scale.set(...scale);
    helper.updateMatrix();
    const piece = shape.index ? shape.toNonIndexed() : shape;
    piece.deleteAttribute('uv');
    if (!piece.hasAttribute('color')) paint(piece, color, top);
    piece.applyMatrix4(helper.matrix);
    if (piece !== shape) shape.dispose();
    return piece;
  });
  const whole = mergeGeometries(pieces);
  pieces.forEach(piece => piece.dispose());
  whole.computeBoundingSphere();
  return whole;
}

/** Distance to an edge between two colours: negative on one side, positive on the other. */
export type Edge = (x: number, y: number, z: number) => number;

/** Splits the triangles that cross an edge, so that each can have one colour and the edge is a clean line. */
export function cut(shape: THREE.BufferGeometry, edge: Edge): THREE.BufferGeometry {
  const place = shape.getAttribute('position');
  const normal = shape.getAttribute('normal');
  const kept: number[] = [];
  for (let i = 0; i < place.count; i += 3) {
    const corners = [i, i + 1, i + 2].map(k => {
      const at = [place.getX(k), place.getY(k), place.getZ(k)] as const;
      return { values: [...at, normal.getX(k), normal.getY(k), normal.getZ(k)], side: edge(...at) };
    });
    for (const sign of [-1, 1]) {
      const outline: number[][] = [];
      corners.forEach((from, k) => {
        const to = corners[(k + 1) % 3]!;
        if (from.side * sign >= 0) outline.push(from.values);
        if (from.side * to.side >= 0) return;
        const share = from.side / (from.side - to.side);
        outline.push(from.values.map((value, n) => value + (to.values[n]! - value) * share));
      });
      if (sign > 0 && corners.every(corner => corner.side === 0)) continue;
      for (let k = 1; k + 1 < outline.length; k++) kept.push(...outline[0]!, ...outline[k]!, ...outline[k + 1]!);
    }
  }
  const parts = new THREE.BufferGeometry();
  const column = (offset: number) => kept.filter((_, i) => i % 6 >= offset && i % 6 < offset + 3);
  parts.setAttribute('position', new THREE.Float32BufferAttribute(column(0), 3));
  parts.setAttribute('normal', new THREE.Float32BufferAttribute(column(3), 3));
  shape.dispose();
  return parts;
}

export const box = (width: number, height: number, depth: number, radius = 0.05) =>
  new RoundedBoxGeometry(width, height, depth, 2, Math.min(radius, width / 2, height / 2, depth / 2));

export const ball = (radius: number, detail = 14) => new THREE.SphereGeometry(radius, detail, Math.ceil(detail * 0.7));

export const rod = (top: number, bottom: number, height: number, sides = 10) =>
  new THREE.CylinderGeometry(top, bottom, height, sides);

/** A limb that hangs from its joint: round at both ends and thinner at one of them. */
export function limb(top: number, bottom: number, length: number, sides = 12): THREE.BufferGeometry {
  const outline: THREE.Vector2[] = [];
  const ROUND = 5;
  for (let i = 0; i <= ROUND; i++) {
    const angle = -Math.PI / 2 + (i / ROUND) * (Math.PI / 2);
    outline.push(new THREE.Vector2(Math.max(Math.cos(angle) * bottom, 0.0001), -length + Math.sin(angle) * bottom));
  }
  for (let i = 0; i <= ROUND; i++) {
    const angle = (i / ROUND) * (Math.PI / 2);
    outline.push(new THREE.Vector2(Math.max(Math.cos(angle) * top, 0.0001), Math.sin(angle) * top));
  }
  return new THREE.LatheGeometry(outline, sides);
}

/** A box without rounded edges, for everything that is never close. */
export const slab = (width: number, height: number, depth: number) => new THREE.BoxGeometry(width, height, depth);
