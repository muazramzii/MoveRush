import * as THREE from 'three';
import { randomFrom } from '../../random';
import { Sheet, type Point } from './sheet';

export interface Ridge {
  /** Metres from the runner. */
  readonly far: number;
  readonly height: number;
  /** How much the outline goes up and down, from 0 to 1. */
  readonly rough: number;
  readonly top: string;
  /** The haze at the foot. */
  readonly low: string;
  readonly seed: number;
  /** Round hills or steep rocks. */
  readonly kind: 'hills' | 'rocks' | 'trees';
  /** Part of the horizon in radians from straight ahead. */
  readonly from?: number;
  readonly to?: number;
}

/** A line of hills around the horizon, painted from its top into the haze. */
export function ridge(sheet: Sheet, { far, height, rough, top, low, seed, kind, from = -1.25, to = 1.25 }: Ridge): void {
  const next = randomFrom(seed);
  const waves = Array.from({ length: 5 }, (_, i) => ({ often: (i + 1) * (2.2 + next() * 2.4), shift: next() * 7, share: 1 / (i + 1.3) }));
  const rocks = Array.from({ length: 9 }, () => ({ at: from + next() * (to - from), wide: 0.05 + next() * 0.1, high: 0.45 + next() * 0.55 }));
  const outline = (angle: number) => {
    const rolling = waves.reduce((sum, { often, shift, share }) => sum + Math.sin(angle * often + shift) * share, 0) / 2;
    // Crowns of different widths next to each other.
    const crowns = Math.abs(Math.sin(angle * 61 + seed + Math.sin(angle * 23) * 1.4));
    if (kind === 'trees') return height * (0.7 + 0.3 * crowns ** 0.6 + rolling * rough * 0.4);
    if (kind === 'hills') return height * (1 - rough + rough * (0.5 + rolling * 0.5));
    // Steep sides and round tops, as limestone hills have them.
    const rock = Math.max(0, ...rocks.map(({ at, wide, high }) => high * Math.sqrt(Math.max(0, 1 - (Math.abs(angle - at) / wide) ** 3.4))));
    return height * (0.08 + rock * (0.95 + 0.05 * Math.sin(angle * 70 + seed)));
  };
  const steps = kind === 'trees' ? 640 : 260;
  const place = (angle: number, y: number): Point => [Math.sin(angle) * far, y, -Math.cos(angle) * far];
  const foot = -14;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [from + (i / steps) * (to - from), from + ((i + 1) / steps) * (to - from)];
    const [highA, highB] = [outline(a), outline(b)];
    const waist = Math.min(highA, highB) * 0.15;
    sheet.quad([place(a, highA), place(b, highB), place(b, waist), place(a, waist)], top, low);
    sheet.quad([place(a, waist), place(b, waist), place(b, foot), place(a, foot)], low, low);
  }
}

export function skyline(ridges: readonly Ridge[]): THREE.BufferGeometry {
  const sheet = new Sheet();
  for (const each of ridges) ridge(sheet, each);
  return sheet.build();
}
