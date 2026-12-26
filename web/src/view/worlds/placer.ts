import { randomFrom } from '../random';
import type { Placer, SegmentPlan, Spot } from './plan';

/** Turns the plan of a segment into a list of places. The same plan gives the same list. */
export function spotsOf(segment: SegmentPlan, seed: number): Spot[] {
  const spots: Spot[] = [];
  const next = randomFrom(seed);
  const { length } = segment;
  const add = (prop: string, x: number, along: number, turn: number, size: number) => {
    if (along >= 0 && along <= length) spots.push({ prop, x, along, turn, size });
  };
  const put: Placer = {
    length,
    one: (prop, x, along, turn = 0, size = 1) => add(prop, x, along, turn, size),
    row(prop, x, every, { from = every / 2, to = length, turn = 0, size = 1, wobble = 0 } = {}) {
      for (let along = from; along <= to; along += every) {
        const shift = () => (next() - 0.5) * 2 * wobble;
        add(prop, x + shift(), along + shift(), turn + shift() * 2, size * (1 + shift() * 0.15));
      }
    },
    plot(prop, side, near, far, [out, every], { from = 0, to = length, size = 1 } = {}) {
      for (let x = near; x <= far; x += out) {
        for (let along = from + every / 2; along <= to; along += every) {
          add(prop, side * (x + (next() - 0.5) * 0.14), along + (next() - 0.5) * 0.14, next() < 0.5 ? 0 : Math.PI, size * (0.9 + next() * 0.2));
        }
      }
    },
    field(prop, side, near, far, count, { from = 0, to = length, size = 1, spread = 0.35 } = {}) {
      for (let i = 0; i < count; i++) {
        const out = near + next() ** 1.35 * (far - near);
        add(prop, side * out, from + ((i + next()) / count) * (to - from), next() * Math.PI * 2, size * (1 + (next() - 0.5) * 2 * spread));
      }
    }
  };
  segment.place(put);
  return spots;
}
