import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { World } from '../src/view/world';
import type { WorldId } from '../src/view/worlds/plan';
import { Traveller } from '../src/view/worlds/traveller';

describe('the way between worlds', () => {
  const opened: WorldId[] = [];
  const arrived: World[] = [];
  let traveller: Traveller;

  beforeEach(() => {
    vi.useFakeTimers();
    opened.length = arrived.length = 0;
    traveller = new Traveller(id => (opened.push(id), { dust: id } as World), world => arrived.push(world));
  });
  afterEach(() => vi.useRealTimers());

  it('shows the first world at once', () => {
    traveller.to('coast');
    expect(arrived).toEqual([{ dust: 'coast' }]);
  });

  it('builds only the world where somebody stops', () => {
    traveller.to('sawah');
    for (const id of ['kampung', 'metro', 'heritage'] as const) {
      traveller.to(id);
      vi.advanceTimersByTime(60);
    }
    vi.advanceTimersByTime(1000);
    expect(opened).toEqual(['sawah', 'heritage']);
  });

  it('does not build the same world again', () => {
    traveller.to('sawah');
    traveller.to('sawah');
    vi.advanceTimersByTime(1000);
    expect(opened).toEqual(['sawah']);
  });

  it('keeps the world of somebody who comes back at once', () => {
    traveller.to('sawah');
    traveller.to('kampung');
    traveller.to('sawah');
    vi.advanceTimersByTime(1000);
    expect(opened).toEqual(['sawah']);
  });
});
