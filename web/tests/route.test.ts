import { describe, expect, it } from 'vitest';
import { APART, Route } from '../src/view/worlds/route';

const LENGTHS = [70, 80, 60, 65, 75, 90];

describe('the order of the segments', () => {
  it('opens as planned, has no gaps and is the same for the same seed', () => {
    const stretches = new Route(LENGTHS, 5).within(0, 5000);
    expect(stretches.slice(0, 2).map(({ segment }) => segment)).toEqual([0, 1]);
    stretches.forEach(({ start, end, segment }, i) => {
      expect(end - start).toBe(LENGTHS[segment]);
      expect(start).toBe(stretches[i - 1]?.end ?? 0);
    });
    expect(new Route(LENGTHS, 5).within(0, 5000)).toEqual(stretches);
    expect(new Route(LENGTHS, 6).within(0, 5000)).not.toEqual(stretches);
  });

  it('never needs a segment twice at the same time, and forgets none', () => {
    for (let seed = 0; seed < 50; seed++) {
      const route = new Route(LENGTHS, seed);
      const order = route.within(0, 6000).map(({ segment }) => segment);
      order.forEach((segment, i) => expect(order.slice(Math.max(0, i - APART), i)).not.toContain(segment));
      for (let from = 0; from < 5800; from += 7) {
        const seen = route.within(from - 12, from + 140).map(({ segment }) => segment);
        expect(new Set(seen).size).toBe(seen.length);
      }
      const counts = LENGTHS.map((_, segment) => order.filter(other => other === segment).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(2);
    }
  });

  it('refuses a world that would show one segment twice', () => {
    expect(() => new Route([70, 70, 70], 1)).toThrow();
  });
});
