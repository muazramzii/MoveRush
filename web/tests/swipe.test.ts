import { describe, expect, it } from 'vitest';
import { motionSettings } from '../src/motion/settings';
import { SwipeGesture } from '../src/motion/swipe';
import { DrawnPlayer, random, type Spot } from './drawn-player';

type Stop = readonly [time: number, x: number, y: number];

const HIP: Spot = [0.5, -0.05];
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** A hand on its way from place to place. Times are seconds after the one before. */
function path(start: number, ...stops: Stop[]): (time: number) => Spot {
  return time => {
    let [x, y] = [stops[0]![1], stops[0]![2]];
    let from = start;
    for (const [seconds, nextX, nextY] of stops) {
      const share = seconds === 0 ? 1 : smooth((time - from) / seconds);
      x += (nextX - x) * share;
      y += (nextY - y) * share;
      from += seconds;
    }
    return [x, y];
  };
}

/** Lifts the right hand to one side, swipes, waits and lets it hang down again. */
const swipe = (start: number, side: 1 | -1, seconds: number, wide = 1) => {
  const [near, far] = [-0.15, 1.05 + 0.2 * wide];
  const [from, to] = side > 0 ? [near, far] : [far, near];
  return path(start, [0, ...HIP], [0.4, from, 0.75], [0.1, from, 0.75], [seconds, to, 0.85], [0.15, to, 0.85], [0.4, ...HIP]);
};

const mirrored = (hand: (time: number) => Spot) => (time: number): Spot => {
  const [x, y] = hand(time);
  return [-x, y];
};

function sidesOf(player: DrawnPlayer, end: number, rate = 30): number[] {
  const gesture = new SwipeGesture(motionSettings());
  const sides: number[] = [];
  for (let time = 0; time < end; time += 1 / rate) {
    const side = gesture.add(player.pose(time));
    if (side !== 0) sides.push(side);
  }
  return sides;
}

describe('a swipe', () => {
  it.each([
    ['quick', { seconds: 0.2 }],
    ['usual', { seconds: 0.35 }],
    ['slow', { seconds: 0.6 }],
    ['far away', { seconds: 0.35, scale: 0.6 }],
    ['close', { seconds: 0.35, scale: 1.3 }],
    ['badly seen', { seconds: 0.35, noise: 0.008 }],
    ['seen 15 times a second', { seconds: 0.35, rate: 15 }]
  ])('counts once, to its own side, with either hand (%s)', (_, { seconds, scale = 1, noise = 0.003, rate = 30 }: { seconds: number; scale?: number; noise?: number; rate?: number }) => {
    let right = 0;
    let all = 0;
    for (let seed = 1; seed <= 25; seed++) {
      for (const side of [1, -1] as const) {
        for (const isLeftHand of [false, true]) {
          const player = new DrawnPlayer(seed);
          player.scale = scale;
          player.noise = noise;
          const start = 0.5 + random(seed)() * 0.1;
          const hand = swipe(start, isLeftHand ? ((-side) as 1 | -1) : side, seconds);
          player.hands = isLeftHand ? time => [mirrored(hand)(time), null] : time => [null, hand(time)];
          const sides = sidesOf(player, 3.5, rate);
          all++;
          if (sides.length === 1 && sides[0] === side) right++;
        }
      }
    }
    expect(all).toBe(100);
    expect(right).toBeGreaterThanOrEqual(98);
  });

  it('counts again when the hand comes back in the air', () => {
    const player = new DrawnPlayer();
    const hand = path(0.5, [0, ...HIP], [0.4, 0, 0.8], [0.3, 1.2, 0.8], [0.5, 0, 0.8], [0.3, 1.2, 0.8], [0.4, ...HIP]);
    player.hands = time => [null, hand(time)];
    expect(sidesOf(player, 4)).toEqual([1, 1]);
  });

  it('counts for somebody who walks aside at the same time', () => {
    const player = new DrawnPlayer().stepTo(0.8, 1);
    const hand = swipe(0.5, -1, 0.35);
    player.hands = time => [null, hand(time)];
    expect(sidesOf(player, 3)).toEqual([-1]);
  });
});

describe('no swipe', () => {
  const nothing = (name: string, prepare: (player: DrawnPlayer) => void) =>
    it(name, () => {
      for (let seed = 1; seed <= 25; seed++) {
        const player = new DrawnPlayer(seed);
        player.noise = 0.005;
        prepare(player);
        expect(sidesOf(player, 8)).toEqual([]);
      }
    });
  const one = (hand: (time: number) => Spot) => (player: DrawnPlayer) => {
    player.hands = time => [null, hand(time)];
  };

  nothing('is wiping the face', one(path(0.5, [0, ...HIP], [0.4, 0.2, 1.3], [0.3, -0.2, 1.35], [0.3, 0.2, 1.3], [0.3, -0.2, 1.35], [0.5, ...HIP])));
  nothing('is waving', one(time => (time < 1 ? HIP : [0.75 + 0.33 * Math.sin((time - 1) * 9), 1.2])));
  nothing('is drinking', one(path(0.5, [0, ...HIP], [0.6, 0.1, 1.15], [2, 0.1, 1.15], [0.6, ...HIP])));
  nothing('is a hand on the hip', one(path(0.5, [0, ...HIP], [0.3, 0.42, 0.15], [2, 0.42, 0.15], [0.3, ...HIP])));
  nothing('is raising both hands to the side', player => {
    player.arms = time => [0.9 * smooth((time - 1) / 0.6), 0.9 * smooth((time - 1.06) / 0.6)];
  });
  nothing('is raising one hand', player => {
    player.arms = time => [0, smooth((time - 1) / 0.7) - smooth((time - 3) / 0.7)];
  });
  nothing('is stretching an arm across the chest with the other one', player => {
    const across = path(0.5, [0, ...HIP], [0.5, -0.8, 0.9], [3, -0.8, 0.9], [0.5, ...HIP]);
    const holds = path(0.4, [0, -0.5, -0.05], [0.4, -0.1, 0.85], [3.2, -0.1, 0.85], [0.5, -0.5, -0.05]);
    player.hands = time => [holds(time), across(time)];
  });
  nothing('is running on the spot with bent arms', player => {
    player.march(0, 8, 150);
    player.hands = time => [[-0.4, 0.45 + 0.35 * Math.sin(time * 7.85)], [0.4, 0.45 - 0.35 * Math.sin(time * 7.85)]];
  });
  nothing('is walking about', player => player.stepTo(1, 1).stepTo(3, -2).stepTo(5, 1.5));
});
