import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** One coloured part of a model. Parts are merged, so that a whole model costs one draw call. */
export interface Part {
  readonly shape: THREE.BufferGeometry;
  readonly color: THREE.ColorRepresentation;
  readonly at?: readonly [number, number, number];
  readonly turn?: readonly [number, number, number];
  readonly scale?: readonly [number, number, number];
}

const helper = new THREE.Object3D();

export function paint(shape: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const { r, g, b } = new THREE.Color(color);
  const { count } = shape.getAttribute('position');
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

/** Joins the parts into one shape with its colours in the vertices. The parts are used up. */
export function build(parts: readonly Part[]): THREE.BufferGeometry {
  const pieces = parts.map(({ shape, color, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] }) => {
    helper.position.set(...at);
    helper.rotation.set(...turn);
    helper.scale.set(...scale);
    helper.updateMatrix();
    const piece = shape.index ? shape.toNonIndexed() : shape;
    piece.deleteAttribute('uv');
    piece.applyMatrix4(helper.matrix);
    if (piece !== shape) shape.dispose();
    return piece.hasAttribute('color') ? piece : paint(piece, color);
  });
  const whole = mergeGeometries(pieces);
  pieces.forEach(piece => piece.dispose());
  whole.computeBoundingSphere();
  return whole;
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

export const matt = (options: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, ...options });
