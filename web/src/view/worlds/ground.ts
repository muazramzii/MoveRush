import * as THREE from 'three';
import { randomFrom } from '../random';
import { LANE_WIDTH } from '../scale';
import type { GroundPoint, Prop, SegmentPlan, WorldPlan } from './plan';

export const TRACK = LANE_WIDTH * 3;
/** Metres between two cross-sections. Short enough for the bend of the way. */
const STEP = 3;
/** Metres in which the ground of a segment changes into the common one at its ends. */
const SEAM = 9;
/** Outside of this the ground has gentle hills. */
const FLAT = 40;

const smooth = (t: number) => {
  const x = Math.min(Math.max(t, 0), 1);
  return x * x * (3 - 2 * x);
};

/** How high a thing stands at a place: on the ground, on the water or beside the track. */
export function footOf(prop: Prop, ground: Ground, water: WorldPlan['water'], x: number, along: number): number {
  if (prop.isLevel) return 0;
  return prop.floats !== undefined && water ? water.level - prop.floats : ground.heightAt(x, along);
}

/** The land beside the track for one segment. */
export class Ground {
  private readonly waves: { readonly x: number; readonly z: number; readonly shift: number }[];
  private readonly color = new THREE.Color();
  private readonly other = new THREE.Color();

  constructor(
    private readonly segment: SegmentPlan,
    private readonly seam: WorldPlan['seam'],
    private readonly seed: number
  ) {
    const next = randomFrom(seed);
    this.waves = Array.from({ length: 3 }, () => ({ x: 0.03 + next() * 0.05, z: 0.05 + next() * 0.08, shift: next() * 6 }));
  }

  /** How high the land is at a place, for what stands on it. */
  heightAt(x: number, along: number): number {
    const name = x < 0 ? 'left' : 'right';
    const out = Math.abs(x);
    let before = this.point(name, 0, along);
    if (out <= before.out) return before.height;
    for (let i = 1; i < this.segment[name].length; i++) {
      const after = this.point(name, i, along);
      if (out <= after.out) return before.height + ((after.height - before.height) * (out - before.out)) / Math.max(after.out - before.out, 0.001);
      before = after;
    }
    return before.height;
  }

  /** The surface with its colours in the corners. */
  shape(): THREE.BufferGeometry {
    const next = randomFrom(this.seed + 1);
    const steps = Math.ceil(this.segment.length / STEP);
    const places: number[] = [];
    const colors: number[] = [];
    const corners: number[] = [];
    for (const name of ['left', 'right'] as const) {
      const side = name === 'left' ? -1 : 1;
      const width = this.segment[name].length;
      const first = places.length / 3;
      for (let step = 0; step <= steps; step++) {
        const along = (step / steps) * this.segment.length;
        for (let i = 0; i < width; i++) {
          const { out, height, color } = this.point(name, i, along);
          places.push(side * out, height, -along);
          const light = 0.95 + next() * 0.1;
          colors.push(color.r * light, color.g * light, color.b * light);
        }
      }
      for (let step = 0; step < steps; step++) {
        for (let i = 0; i + 1 < width; i++) {
          const a = first + step * width + i;
          const [b, c, d] = [a + 1, a + width, a + width + 1];
          // Seen from above both sides have to turn the same way.
          if (side > 0) corners.push(a, b, c, b, d, c);
          else corners.push(a, c, b, b, c, d);
        }
      }
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
    shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    shape.setIndex(corners);
    shape.computeVertexNormals();
    return shape;
  }

  private point(name: 'left' | 'right', index: number, along: number): { out: number; height: number; color: THREE.Color } {
    const { length } = this.segment;
    const own = smooth(Math.min(along, length - along) / SEAM);
    const point = this.segment[name][index]!;
    const end: GroundPoint = this.seam[name][index]!;
    const out = end[0] + (point[0] - end[0]) * own;
    const rolling = own * smooth((out - FLAT) / 40) * this.waves.reduce((sum, wave) => sum + Math.sin(out * wave.x + along * wave.z + wave.shift), 0);
    return { out, height: end[1] + (point[1] - end[1]) * own + rolling * 0.7, color: this.color.set(end[2]).lerp(this.other.set(point[2]), own) };
  }
}
