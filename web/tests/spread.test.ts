import { expect, it } from 'vitest';
import { spread } from '../src/ui/spread';

const WIDTHS = [150, 240, 210];

it('leaves labels where they are when there is room', () => {
  expect(spread([150, 480, 800], WIDTHS, 960, 8)).toEqual([150, 480, 800]);
});

// The room of a wide camera and of an old one, with a player as far beside the middle as the measuring allows.
it.each([
  [960, 318],
  [960, 642],
  [720, 198],
  [720, 522]
])('in a picture of %i with the player at %i nothing overlaps or is cut off', (room, player) => {
  const [left, right] = [player - 54, player + 54];
  const places = spread([left / 2, player, (right + room) / 2], WIDTHS, room, 8);
  const edges = places.flatMap((place, i) => [place - WIDTHS[i]! / 2, place + WIDTHS[i]! / 2]);
  expect(edges[0]).toBeGreaterThanOrEqual(0);
  expect(edges[2]! - edges[1]!).toBeGreaterThanOrEqual(7.99);
  expect(edges[4]! - edges[3]!).toBeGreaterThanOrEqual(7.99);
  expect(edges[5]).toBeLessThanOrEqual(room);
});
