import * as THREE from 'three';
import { randomFrom } from '../random';
import { ball, build, type Part } from '../shapes';
import type { WorldPlan } from './plan';

/** Soft white heaps that drift very slowly, high up or as mist between the hills. */
export function cloudShape({ color, count }: WorldPlan['clouds'], seed: number, isMist = false): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const parts: Part[] = [];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * (0.12 + (0.76 * (i + next() * 0.7)) / count);
    const far = 165 + next() * 30;
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const height = isMist ? 1 + next() * 7 : 34 + next() * 42;
    const size = (isMist ? 7 : 5) + next() * 6;
    const puffs = 5 + Math.floor(next() * 4);
    for (let k = 0; k < puffs; k++) {
      const share = (k + 0.5) / puffs - 0.5;
      const radius = size * (1.05 - Math.abs(share) * 1.2) * (0.8 + next() * 0.4);
      // Along the horizon, whichever way that is from here.
      const shift = share * size * 5;
      parts.push({
        shape: ball(radius, 12),
        color,
        at: [x - Math.sin(angle) * shift, height + radius * 0.45, z + Math.cos(angle) * shift],
        scale: [1, isMist ? 0.3 : 0.62, 1]
      });
    }
  }
  const shape = build(parts);
  shadeBelow(shape);
  return shape;
}

/** Clouds are lit from above. */
function shadeBelow(shape: THREE.BufferGeometry): void {
  const normal = shape.getAttribute('normal');
  const color = shape.getAttribute('color');
  for (let i = 0; i < normal.count; i++) {
    const light = 0.86 + 0.14 * Math.min(1, Math.max(0, normal.getY(i) * 1.4 + 0.6));
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * (light * 0.5 + 0.5));
  }
}
