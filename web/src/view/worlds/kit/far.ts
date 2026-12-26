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
    // Where a line ends before the edge of the picture, it sinks into the haze.
    const end = Math.min(1, Math.max(0, Math.min(angle - from, to - angle) / 0.16));
    return shape(angle) * end * (2 - end);
  };
  const shape = (angle: number) => {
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

/** One great mountain with a broken top of bare stone. Its outline is invented. */
export function massif(sheet: Sheet, { at, far, height, wide, stone, forest, haze }: { at: number; far: number; height: number; wide: number; stone: string; forest: string; haze: string }): void {
  const HORNS = [[-0.34, 0.8], [-0.27, 0.93], [-0.2, 0.86], [-0.12, 1], [-0.05, 0.9], [0.03, 0.95], [0.1, 0.84], [0.17, 0.9], [0.25, 0.76]] as const;
  const outline: (readonly [number, number])[] = [[-1, 0.06], [-0.78, 0.24], [-0.56, 0.44], [-0.42, 0.66], ...HORNS.flatMap(([x, y]) => [[x, y], [x + 0.035, y - 0.1]] as const), [0.34, 0.6], [0.5, 0.42], [0.74, 0.22], [1, 0.06]];
  const place = (x: number, y: number): Point => {
    const angle = at + x * wide;
    return [Math.sin(angle) * far, y * height, -Math.cos(angle) * far];
  };
  outline.slice(1).forEach(([x, y], i) => {
    const [x0, y0] = outline[i]!;
    // Bare stone reaches down between the trees, light on one side and in shade on the other.
    const [foot0, foot] = [y0 * (i % 2 === 0 ? 0.62 : 0.5), y * (i % 2 === 0 ? 0.5 : 0.62)];
    const shade = y < y0 ? forest : stone;
    sheet.quad([place(x0, y0), place(x, y), place(x, foot), place(x0, foot0)], stone, shade);
    sheet.quad([place(x0, foot0), place(x, foot), place(x, 0), place(x0, 0)], forest, haze);
    sheet.quad([place(x0, 0), place(x, 0), place(x, -0.4), place(x0, -0.4)], haze, haze);
  });
}
