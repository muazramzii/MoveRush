import * as THREE from 'three';
import { expect, test } from 'vitest';
import { cut } from '../src/view/shapes';

const areaOf = (shape: THREE.BufferGeometry) => {
  const place = shape.getAttribute('position');
  const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(place, i);
  let area = 0;
  for (let i = 0; i < place.count; i += 3) area += new THREE.Triangle(corner(i), corner(i + 1), corner(i + 2)).getArea();
  return area;
};

test('a cut keeps the whole surface and leaves no triangle on both sides', () => {
  const ball = new THREE.SphereGeometry(1, 20, 14).toNonIndexed();
  const before = areaOf(ball);
  const edge = (x: number, y: number) => y - 0.2 + x * 0.7;
  const parts = cut(ball, edge);
  expect(areaOf(parts)).toBeCloseTo(before, 4);
  const place = parts.getAttribute('position');
  for (let i = 0; i < place.count; i += 3) {
    const sides = [i, i + 1, i + 2].map(k => edge(place.getX(k), place.getY(k)));
    expect(Math.min(...sides) < -1e-6 && Math.max(...sides) > 1e-6).toBe(false);
  }
});
