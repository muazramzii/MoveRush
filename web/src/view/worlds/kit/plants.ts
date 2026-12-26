import * as THREE from 'three';
import { randomFrom } from '../../random';
import { ball, build, rod, type Part } from '../../shapes';
import { Sheet, type Point } from './sheet';

const BARK = ['#8a6a4a', '#7a5b3e'];

/** Colours of a plant from the stem to the tip. */
export interface Leaves {
  readonly stem: string;
  readonly middle: string;
  readonly tip: string;
}

export const PALM: Leaves = { stem: '#1f5a3a', middle: '#3f8f4c', tip: '#a7c95a' };
export const BROAD: Leaves = { stem: '#2c6b3a', middle: '#4f9f49', tip: '#a9d062' };

const mix = (a: string, b: string, share: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), share).getHexString()}`;

/** One feathered leaf of a palm, from its base outwards. */
function frond(sheet: Sheet, base: Point, angle: number, length: number, rise: number, droop: number, leaves: Leaves): void {
  const steps = 9;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const at = (share: number, side = 0, down = 0): Point => {
    const out = length * share;
    return [base[0] + cos * out - sin * side, base[1] + rise * share - droop * share * share - down, base[2] + sin * out + cos * side];
  };
  for (let i = 0; i < steps; i++) {
    const [from, to] = [i / steps, (i + 0.95) / steps];
    const reach = 0.5 * Math.sin(Math.PI * Math.min(0.94, 0.16 + from * 0.86)) + 0.06;
    const inner = mix(leaves.stem, leaves.middle, from);
    const outer = mix(leaves.middle, leaves.tip, 0.25 + from * 0.75);
    for (const side of [-1, 1]) {
      const lean: Point = [cos * -0.2 - sin * side * 0.5, 0.85, sin * -0.2 + cos * side * 0.5];
      const tip = at(Math.min(1.08, to + 0.09), side * reach, reach * (0.45 + from * 0.4));
      sheet.triangle([at(from), at(to), tip], [inner, inner, outer], lean);
    }
  }
}

/** A coconut palm with a bent trunk. */
export function coconut(seed = 1, height = 6.4): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const parts: Part[] = [];
  const rings = 9;
  const bow = 0.7 + next() * 0.9;
  const along = (share: number): Point => [bow * share * share, height * share, 0];
  for (let i = 0; i < rings; i++) {
    const [a, b] = [along(i / rings), along((i + 1) / rings)];
    const lean = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const thick = 0.17 - i * 0.009;
    parts.push({ shape: rod(thick - 0.012, thick + (i === 0 ? 0.09 : 0.01), (height / rings) * 1.04, 8), color: BARK[1]!, top: BARK[0]!, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], turn: [0, 0, -lean] });
  }
  const crown = along(1);
  const sheet = new Sheet();
  const count = 13;
  for (let i = 0; i < count; i++) {
    const isUpper = i % 3 === 0;
    frond(sheet, crown, (i / count) * Math.PI * 2 + next() * 0.3, 2.5 + next() * 0.7, isUpper ? 1.5 : 0.75, isUpper ? 1.9 : 2.2 + next() * 0.7, PALM);
  }
  for (let i = 0; i < 5; i++) {
    parts.push({ shape: ball(0.15, 8), color: '#7d8f36', top: '#c9a544', at: [crown[0] + Math.cos(i * 1.3) * 0.21, crown[1] - 0.12, Math.sin(i * 1.3) * 0.21], scale: [1, 1.15, 1] });
  }
  return build([...parts, { shape: sheet.build(), color: '#fff' }]);
}

/** Broad torn leaves around a short green trunk. */
export function banana(seed = 2): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const sheet = new Sheet();
  const parts: Part[] = [];
  for (const [x, z, tall] of [[0, 0, 1.7], [0.45, 0.25, 1.15]] as const) {
    parts.push({ shape: rod(0.07, 0.12, tall, 8), color: '#7f9a4a', top: '#a8bf63', at: [x, tall / 2, z] });
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + next() * 0.5;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const length = (1.35 + next() * 0.4) * (tall / 1.7);
      const lift = 0.7 + next() * 0.5;
      const at = (share: number, side: number): Point => {
        const wide = side * 0.27 * Math.sin(Math.PI * Math.min(0.97, 0.12 + share * 0.86));
        return [x + cos * length * share - sin * wide, tall + lift * share - 1.35 * share * share - Math.abs(wide) * 0.45, z + sin * length * share + cos * wide];
      };
      for (let k = 0; k < 5; k++) {
        const [a, b] = [k / 5, (k + 0.96) / 5];
        for (const side of [-1, 1]) {
          const lean: Point = [-sin * side * 0.45, 0.88, cos * side * 0.45];
          sheet.quad([at(a, 0), at(b, 0), at(b, side), at(a, side)], '#5fae4b', k > 3 ? '#c3d467' : '#3d8f45', lean);
        }
      }
    }
  }
  return build([...parts, { shape: sheet.build(), color: '#fff' }]);
}

/** A round tree of several crowns, darker below. */
export function tree(seed = 3, leaves: Leaves = BROAD, height = 4.6): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const trunk = height * 0.42;
  const parts: Part[] = [{ shape: rod(0.15, 0.27, trunk * 1.2, 8), color: BARK[1]!, top: BARK[0]!, at: [0, trunk * 0.6, 0] }];
  const crowns = 8;
  for (let i = 0; i < crowns; i++) {
    const angle = (i / crowns) * Math.PI * 2 + next();
    const isTop = i >= crowns - 2;
    const out = isTop ? 0.25 : height * (0.2 + next() * 0.09);
    const size = height * (isTop ? 0.24 : 0.17 + next() * 0.06);
    parts.push({
      shape: ball(size, 11),
      color: leaves.stem,
      top: isTop ? leaves.tip : leaves.middle,
      at: [Math.cos(angle) * out, trunk + height * (isTop ? 0.36 : 0.15 + next() * 0.12), Math.sin(angle) * out],
      scale: [1.12, 0.84, 1.12]
    });
  }
  return build(parts);
}

export function shrub(seed = 4, leaves: Leaves = BROAD, bloom?: string): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const parts: Part[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.7 + next();
    const size = 0.34 + next() * 0.2;
    const out = i === 0 ? 0 : 0.38;
    parts.push({ shape: ball(size, 9), color: leaves.stem, top: i % 2 === 0 ? leaves.tip : leaves.middle, at: [Math.cos(angle) * out, size * 0.62, Math.sin(angle) * out], scale: [1.1, 0.9, 1.1] });
  }
  if (bloom) {
    for (let i = 0; i < 14; i++) {
      const [angle, up] = [next() * Math.PI * 2, next()];
      const out = 0.68 * Math.cos(up * 1.2);
      parts.push({ shape: ball(0.055, 6), color: bloom, at: [Math.cos(angle) * out, 0.25 + up * 0.5, Math.sin(angle) * out] });
    }
  }
  return build(parts);
}

/** A handful of blades that lean outwards. */
export function tuft(seed: number, count: number, height: number, leaves: Leaves, spread = 0.2): THREE.BufferGeometry {
  const sheet = new Sheet();
  blades(sheet, randomFrom(seed), 0, 0, count, height, leaves, spread);
  return sheet.build();
}

function blades(sheet: Sheet, next: () => number, x: number, z: number, count: number, height: number, leaves: Leaves, spread: number): void {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + next();
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const tall = height * (0.75 + next() * 0.4);
    const out = spread * (0.5 + next());
    const wide = 0.028 + height * 0.022;
    const at = (share: number, side: number, up: number): Point => [x + cos * out * share - sin * side, up * tall, z + sin * out * share + cos * side];
    sheet.quad([at(0.1, -wide, 0), at(0.1, wide, 0), at(0.5, wide * 0.8, 0.62), at(0.5, -wide * 0.8, 0.62)], leaves.stem, leaves.middle);
    sheet.triangle([at(0.5, -wide * 0.8, 0.62), at(0.5, wide * 0.8, 0.62), at(1.25, 0, 1)], [leaves.middle, leaves.middle, leaves.tip]);
  }
}

/** A piece of a paddy field: several plants in rows, with drooping ears once they are ripe. */
export function paddy(seed: number, leaves: Leaves, ear?: string): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const sheet = new Sheet();
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5; i++) {
      const [x, z] = [(row - 1) * 0.44 + next() * 0.1, (i - 2) * 0.42 + next() * 0.12];
      blades(sheet, next, x, z, 5, 0.72, leaves, 0.2);
      if (!ear) continue;
      for (let k = 0; k < 3; k++) {
        const angle = next() * Math.PI * 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const high = 0.72 + next() * 0.14;
        const at = (out: number, up: number, side = 0): Point => [x + cos * out - sin * side, up, z + sin * out + cos * side];
        sheet.quad([at(0.05, high, -0.035), at(0.05, high, 0.035), at(0.24, high - 0.03, 0.045), at(0.24, high - 0.03, -0.045)], ear, mix(ear, '#fff1b8', 0.35));
        sheet.triangle([at(0.24, high - 0.03, -0.045), at(0.24, high - 0.03, 0.045), at(0.35, high - 0.19)], [ear, ear, mix(ear, '#8a5a20', 0.25)]);
      }
    }
  }
  return sheet.build();
}

/** Tall canes that lean apart at the top. */
export function bamboo(seed = 7): THREE.BufferGeometry {
  const next = randomFrom(seed);
  const parts: Part[] = [];
  const sheet = new Sheet();
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const tall = 4.2 + next() * 1.8;
    const lean = 0.1 + next() * 0.1;
    parts.push({ shape: rod(0.035, 0.055, tall, 6), color: '#5e8a3c', top: '#b9c65f', at: [cos * (0.3 + tall * lean * 0.5), tall / 2, sin * (0.3 + tall * lean * 0.5)], turn: [sin * lean, 0, -cos * lean] });
    for (let k = 0; k < 7; k++) {
      const up = 0.45 + (k / 7) * 0.58;
      const [x, y, z] = [cos * (0.3 + tall * lean * up), tall * up, sin * (0.3 + tall * lean * up)];
      const way = next() * Math.PI * 2;
      for (const turn of [-0.35, 0.35]) {
        const [dx, dz] = [Math.cos(way + turn), Math.sin(way + turn)];
        sheet.triangle([[x, y, z], [x + dx * 0.34 - dz * 0.09, y + 0.02, z + dz * 0.34 + dx * 0.09], [x + dx * 0.78, y - 0.3, z + dz * 0.78]], ['#3f8745', '#66a84c', '#b9d567']);
      }
    }
  }
  return build([...parts, { shape: sheet.build(), color: '#fff' }]);
}
