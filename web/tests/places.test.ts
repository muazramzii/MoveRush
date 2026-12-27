import { describe, expect, it } from 'vitest';
import type { Gesture } from '../src/motion/interpreter';
import { DrawnPlayer, hop, pulse, random, smooth, sum, TORSO, type Curve } from './drawn-player';
import { FlowSession } from './flow-session';

const begin = (rate = 30, seed = 1) => {
  const player = new DrawnPlayer(seed).march(5, 300, 130);
  const session = new FlowSession(player, rate).start();
  return { player, session, start: session.now + 1, seen: () => session.gestures.map(item => item.gesture) };
};

/** Bends the back: the shoulders come down and the hips stay. */
const bow = (player: DrawnPlayer, down: Curve) => {
  const upright = player.pose.bind(player);
  player.pose = time => {
    const { points, ...rest } = upright(time);
    return { ...rest, points: points.map((point, joint) => ([0, 1].includes(joint) ? { ...point, y: point.y - down(time) * TORSO } : point)) };
  };
};

describe('between the lines', () => {
  it('the runner is where the player stands, for as long as they like', () => {
    const { player, session, start } = begin();
    player.stepTo(start, 0.9).stepTo(start + 5, -0.9).stepTo(start + 10, -0.9).stepTo(start + 15, 1.8, 0.7);
    for (const [at, lane] of [[4, 1], [9, 0], [14, -1], [19, 1]] as const) {
      session.until(start + at);
      expect([session.lane, session.flow.side]).toEqual([lane, lane]);
    }
    expect(session.gestures).toHaveLength(5);
  });

  it('a player who takes steps of any size is followed', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { player, session, start } = begin(seed % 2 ? 30 : 15, seed);
      const next = random(seed);
      let place = 0;
      for (let i = 0; i < 15; i++) {
        const goal = (Math.floor(next() * 3) - 1) * (0.75 + next() * 0.5);
        const at = start + i * 1.2;
        player.stepTo(at, goal - place, 0.3 + next() * 0.3);
        place = goal;
        session.until(at + 1.1);
        expect(session.lane).toBe(Math.round(Math.sign(goal)));
      }
    }
  });

  it('a lean across a line counts until the player is upright again', () => {
    const { player, session, start, seen } = begin();
    player.lean = sum(pulse(start, 0.6, 0.8), pulse(start + 3, 0.6, -0.8));
    session.until(start + 6);
    expect(seen()).toEqual(['right', 'left', 'left', 'right']);
  });

  it('nothing happens until the chest is close to a line', () => {
    const { player, session, start, seen } = begin();
    player.walk = time => 0.35 * Math.sin((time - start) * 3) * Math.min(1, Math.max(0, time - start));
    session.until(start + 30);
    expect(seen()).toEqual([]);
  });

  it('the lines stay in the picture where they are', () => {
    const { player, session, start } = begin();
    const lines = () => session.flow.borders!.map(x => x / TORSO);
    expect(lines()[0]).toBeCloseTo(-0.5, 1);
    expect(lines()[1]).toBeCloseTo(0.5, 1);
    player.stepTo(start, 0.9);
    session.until(start + 3);
    // Only the line that was crossed waits a little further inside for the way back.
    expect(lines()[0]).toBeCloseTo(-0.5, 1);
    expect(lines()[1]).toBeCloseTo(0.35, 1);
  });

  it('somebody who comes back to another place is there at once', () => {
    const { player, session, start } = begin();
    player.isHidden = time => time > start && time < start + 1.5;
    player.stepTo(start + 0.5, -0.9);
    session.until(() => session.flow.stage === 'lost');
    session.until(() => session.flow.stage === 'running');
    session.until(session.now + 0.3);
    expect(session.lane).toBe(-1);
  });
});

describe('a duck right after a change of lanes', () => {
  const moves = {
    'a step': (player: DrawnPlayer, at: number) => void player.stepTo(at, 0.9, 0.35),
    'a lean': (player: DrawnPlayer, at: number) => void (player.lean = pulse(at, 1.5, 0.8)),
    'a step with a small hop': (player: DrawnPlayer, at: number) => {
      player.stepTo(at, 0.9, 0.35).hops.push(hop(at + 0.05, 0.16, 0.05, 0.1));
    }
  };

  it.each(Object.entries(moves).flatMap(([name, move]) => [0.15, 0.3, 0.5].map(after => ({ name, move, after }))))(
    'is seen within a fifth of a second, $after s after the start of $name',
    ({ move, after }) => {
      const delays: number[] = [];
      for (let seed = 1; seed <= 20; seed++) {
        const { player, session, start, seen } = begin(30, seed);
        const at = start + seed * 0.013;
        move(player, at);
        player.squat = pulse(at + after, 0.5, 0.55);
        session.until(at + 1.2);
        expect(seen()).toEqual(['right', 'crouch']);
        delays.push(session.gestures[1]!.time - at - after);
      }
      expect(delays.sort((a, b) => a - b)[18]).toBeLessThan(0.2);
    }
  );

  it('counts when the player only bends forward, and ends when they are upright', () => {
    const { player, session, start, seen } = begin();
    player.stepTo(start, 0.9, 0.35);
    bow(player, pulse(start + 0.3, 1, 0.55, 0.25));
    let low = 0;
    session.played = (_, seconds) => (low += session.flow.isCrouching ? seconds : 0);
    session.until(start + 4);
    expect(seen()).toEqual(['right', 'crouch']);
    expect(low).toBeGreaterThan(1);
    expect(low).toBeLessThan(1.5);
  });
});

describe('somebody who moves away from the camera', () => {
  /** The camera hangs at the height of the hips, or lower or higher by a share of the picture. */
  const away = (player: DrawnPlayer, start: number, size: number, seconds: number, camera: number) => {
    const near = player.pose.bind(player);
    player.pose = time => {
      const { points, ...rest } = near(time);
      const share = 1 + (size - 1) * smooth((time - start) / seconds);
      return { ...rest, points: points.map(point => ({ ...point, x: point.x * share, y: (point.y - camera) * share + camera })) };
    };
  };

  it.each([
    [0.8, 2, 0],
    [0.7, 2, 0],
    [0.7, 10, 0],
    [0.8, 2, -0.2],
    [0.7, 2, -0.2],
    [0.7, 10, -0.2]
  ])('to a size of %f in %i s is not ducking, and gets up again after a duck (camera %f)', (size, seconds, camera) => {
    const { player, session, start, seen } = begin();
    away(player, start, size, seconds, camera);
    session.until(start + seconds + 3);
    expect(seen()).toEqual([]);
    player.squat = pulse(session.now + 0.3, 0.6, 0.55);
    session.until(session.now + 0.8);
    expect([seen(), session.flow.isCrouching]).toEqual([['crouch'], true]);
    session.until(session.now + 1.2);
    expect(session.flow.isCrouching).toBe(false);
  });
});

describe('is no duck', () => {
  const moves: Record<string, [(player: DrawnPlayer, at: number) => void, Gesture[]]> = {
    'a lean that lowers the shoulders': [
      (player, at) => {
        player.lean = pulse(at, 0.5, 0.8, 0.25);
        bow(player, time => 1 - Math.sqrt(1 - pulse(at, 0.5, 0.56, 0.25)(time) ** 2));
      },
      ['right', 'left']
    ],
    'a quick dip': [(player, at) => (player.squat = pulse(at, 0.05, 0.28, 0.12)), []],
    'a wide step': [(player, at) => (player.stepTo(at, 1.6, 0.5).squat = pulse(at, 0.1, 0.2)), ['right']],
    'the landing of a jump': [
      (player, at) => {
        player.stand(at - 0.4, at + 0.8);
        player.hops.push(hop(at, 0.45, 0.25, 0.4));
      },
      ['jump']
    ]
  };

  it.each(Object.keys(moves))('%s', name => {
    const [move, expected] = moves[name]!;
    for (let seed = 1; seed <= 10; seed++) {
      const { player, session, start, seen } = begin(30, seed);
      move(player, start);
      session.until(start + 3);
      expect(seen()).toEqual(expected);
    }
  });
});

it('a real jump right after a step still counts', () => {
  for (const after of [0.15, 0.35, 0.5])
    for (let seed = 1; seed <= 10; seed++) {
      const { player, session, start, seen } = begin(30, seed);
      player.stepTo(start, 0.9, 0.35).stand(start + after - 0.35, start + after + 0.8);
      player.hops.push(hop(start + after, 0.4));
      session.until(start + 3);
      expect(seen()).toEqual(['right', 'jump']);
    }
});
