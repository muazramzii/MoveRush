import { describe, expect, it } from 'vitest';
import { DrawnPlayer, pulse, random, sum, TORSO } from './drawn-player';
import { FlowSession } from './flow-session';

const begin = (change: (player: DrawnPlayer) => void = () => undefined, rate = 30) => {
  const player = new DrawnPlayer();
  change(player);
  const session = new FlowSession(player, rate).start();
  return { player, session, start: session.now + 1, seen: () => session.gestures.map(item => item.gesture) };
};

/** A player who walks between three places on the floor. Returns the lanes that were meant and those that were seen. */
function wander(seed: number, { rate = 30, noise = 0.003, size = 0.9, seconds = 0.45, pause = 1.2 }) {
  const next = random(seed);
  const player = new DrawnPlayer(seed);
  player.noise = noise;
  player.march(5, 200, 100 + next() * 60);
  const session = new FlowSession(player, rate).start();
  const meant: string[] = [];
  let at = session.now + 1;
  let place = 0;
  for (let i = 0; i < 12; i++) {
    const side = place === 0 ? (next() < 0.5 ? -1 : 1) : -place;
    const lanes = place !== 0 && next() < 0.3 ? 2 : 1;
    player.stepTo(at, side * lanes * size * (0.9 + next() * 0.2), seconds * (lanes === 2 ? 1.5 : 1));
    meant.push(...Array<string>(lanes).fill(side < 0 ? 'left' : 'right'));
    place += side * lanes;
    at += pause;
  }
  session.until(at);
  return { meant, seen: session.gestures.map(item => item.gesture), stage: session.flow.stage };
}

describe('steps to the side', () => {
  it('move one lane, and the step back moves it back', () => {
    const { player, session, start, seen } = begin();
    [0.8, -0.8, -0.8, 0.8].forEach((by, i) => player.stepTo(start + i * 2, by));
    session.until(start + 8);
    expect(seen()).toEqual(['right', 'left', 'left', 'right']);
  });

  it('count again to the same side', () => {
    const { player, session, start, seen } = begin();
    [0.8, 0.8, -0.8, -0.8].forEach((by, i) => player.stepTo(start + i, by));
    session.until(start + 5);
    expect(seen()).toEqual(['right', 'right', 'left', 'left']);
  });

  it('count when somebody goes back before both feet came to rest', () => {
    const { player, session, start, seen } = begin();
    player.stepTo(start, 0.9, 0.3).stepTo(start + 0.33, -0.9, 0.3);
    session.until(start + 2);
    expect(seen()).toEqual(['right', 'left']);
  });

  it.each([
    { name: 'while marching' },
    { name: 'with a slow camera', rate: 15, noise: 0.006 },
    { name: 'with a restless picture', noise: 0.012 },
    { name: 'of a careful player', size: 0.6, seconds: 0.9, pause: 1.8 },
    { name: 'of a player who takes large ones', size: 1.3 },
    { name: 'of a quick player', seconds: 0.25, pause: 0.7 }
  ])('are all seen $name', options => {
    for (let seed = 1; seed <= 8; seed++) {
      const { meant, seen, stage } = wander(seed, options);
      expect(seen).toEqual(meant);
      expect(stage).toBe('running');
    }
  });

  it('give a new middle from which a lean counts once', () => {
    const { player, session, start, seen } = begin();
    player.stepTo(start, 1);
    player.lean = sum(pulse(start + 2, 0.4, -0.6), pulse(start + 4, 0.4, 0.6));
    session.until(start + 6);
    expect(seen()).toEqual(['right', 'left', 'right']);
  });

  it('take the lines along that show where the next lane begins', () => {
    const { player, session, start } = begin();
    const middle = () => {
      const [left, right] = session.flow.borders!;
      return [(left + right) / 2 / TORSO, (right - left) / 2 / TORSO];
    };
    expect(middle()[0]).toBeCloseTo(0, 1);
    expect(middle()[1]).toBeCloseTo(0.35, 1);
    player.stepTo(start, 1);
    session.until(start + 2);
    expect(middle()[0]).toBeCloseTo(1, 1);
    // Just before a line nothing happens, and just behind it the runner changes the lane.
    player.lean = sum(pulse(start + 2.5, 0.4, 0.27), pulse(start + 4, 0.4, 0.45));
    session.until(start + 3.8);
    expect(session.gestures).toHaveLength(1);
    session.until(start + 6);
    expect(session.gestures).toHaveLength(2);
  });

  it('are no reason to measure the player again after a break', () => {
    const { player, session, start } = begin();
    player.stepTo(start, 1).stepTo(start + 1, 1);
    session.until(start + 2);
    session.flow.pause();
    session.until(start + 9);
    session.flow.resume();
    session.until(() => session.flow.stage === 'running', 6);
    expect(session.flow.stage).toBe('running');
    expect(session.stages.filter(stage => stage === 'calibrating')).toHaveLength(1);
  });
});

it('a lean counts once, even when the feet shuffle', () => {
  const { player, session, start, seen } = begin();
  player.lean = pulse(start, 0.4, 0.6);
  player.stepTo(start, 0.2, 0.2).stepTo(start + 0.6, -0.2, 0.2);
  session.until(start + 3);
  expect(seen()).toEqual(['right']);
});

it('one foot to the side and back is a lean', () => {
  const { player, session, start, seen } = begin();
  const out = pulse(start, 0.4, 0.8, 0.25);
  player.walk = time => out(time) * 0.6;
  player.feet = time => [-out(time) * 0.6, out(time) * 0.4];
  session.until(start + 3);
  expect(seen()).toEqual(['right']);
});
