import { describe, expect, it } from 'vitest';
import type { Gesture } from '../src/motion/interpreter';
import { DrawnPlayer, hop, pulse, random, sum, type Curve } from './drawn-player';
import { motionSettings, type LaneStyle } from '../src/motion/settings';
import { FlowSession, leaning } from './flow-session';

interface Move {
  readonly gesture: Gesture;
  readonly time: number;
}

/**
 * A player who marches and makes a movement every 1.6 to 2.6 seconds, each a little different. People
 * stop marching for a jump or a crouch and go on afterwards. Between fixed lines the way back counts as well.
 */
function shuffled(seed: number, count: number, start: number, lanes: LaneStyle) {
  const next = random(seed);
  const between = (low: number, high: number) => low + next() * (high - low);
  const player = new DrawnPlayer(seed);
  player.march(start, 1000, between(100, 150), between(0.22, 0.4), between(0.02, 0.06));
  const leans: Curve[] = [];
  const squats: Curve[] = [];
  const moves: Move[] = [];
  let time = start + 2;
  for (let i = 0; i < count; i++) {
    const gesture = (['left', 'right', 'jump', 'crouch'] as const)[Math.floor(next() * 4)]!;
    let length = 0.6;
    if (gesture === 'jump') {
      player.stand(time - 0.4, time + 0.75);
      player.hops.push(hop(time, between(0.3, 0.6)));
    } else if (gesture === 'crouch') {
      length = between(0.4, 2.2);
      player.stand(time - 0.1, time + length + 0.4);
      squats.push(pulse(time, length, between(0.5, 0.8), between(0.18, 0.3)));
    } else {
      const hold = between(0.1, 0.5);
      const deep = lanes === 'lean' ? between(0.5, 0.8) : between(0.65, 1);
      const ramp = between(0.15, 0.25);
      leans.push(pulse(time, hold, deep * (gesture === 'left' ? -1 : 1), ramp));
      if (lanes === 'position') moves.push({ gesture: gesture === 'left' ? 'right' : 'left', time: time + ramp + hold });
    }
    moves.push({ gesture, time });
    time += length + between(1, 2);
  }
  player.lean = sum(...leans);
  player.squat = sum(...squats);
  return { player, moves, end: time };
}

/** Pairs what was seen with what was drawn. A movement counts within a second. */
function compare(moves: Move[], seen: { gesture: Gesture; time: number }[]) {
  const left = [...seen];
  const delays: number[] = [];
  for (const move of moves) {
    const index = left.findIndex(
      item => item.gesture === move.gesture && item.time > move.time - 0.05 && item.time < move.time + 1
    );
    if (index < 0) continue;
    delays.push(left[index]!.time - move.time);
    left.splice(index, 1);
  }
  return { delays, added: left.length };
}

/** Several players with twenty movements each. */
function measure(rate: number, noise: number, scale: number, lanes: LaneStyle, players = 8) {
  let drawn = 0;
  let added = 0;
  let recognised = 0;
  for (let seed = 1; seed <= players; seed++) {
    const { player, moves, end } = shuffled(seed, 20, 8, lanes);
    player.noise = noise;
    player.scale = scale;
    const session = new FlowSession(player, rate, motionSettings(), lanes).start();
    expect(session.flow.stage).toBe('running');
    const result = compare(moves, session.until(end).gestures);
    drawn += moves.length;
    recognised += result.delays.length;
    added += result.added;
  }
  return { share: recognised / drawn, added: added / drawn };
}

describe.each(['position', 'lean'] as const)('at least 95 of 100 movements are recognised and hardly any is added (%s)', lanes => {
  it.each([
    { rate: 60, noise: 0.003, scale: 1 },
    { rate: 30, noise: 0.003, scale: 1 },
    { rate: 30, noise: 0.01, scale: 1 },
    { rate: 30, noise: 0.003, scale: 0.7 },
    { rate: 30, noise: 0.006, scale: 0.7 },
    { rate: 24, noise: 0.005, scale: 1 },
    { rate: 15, noise: 0.005, scale: 1 }
  ])('$rate pictures a second, error $noise, size $scale', ({ rate, noise, scale }) => {
    const { share, added } = measure(rate, noise, scale, lanes);
    expect(share).toBeGreaterThanOrEqual(0.95);
    expect(added).toBeLessThanOrEqual(0.02);
  });
});

describe('ducking', () => {
  it.each([0.3, 1, 4, 10])('lasts as long as the player stays down (%s seconds)', hold => {
    const player = new DrawnPlayer().march(5, 100, 130);
    const session = new FlowSession(player).start();
    const start = session.now + 3;
    player.stand(start - 0.1, start + hold + 0.4);
    player.squat = pulse(start, hold, 0.6);
    let low = 0;
    let stops = 0;
    session.played = (_, seconds) => {
      if (session.flow.isCrouching) low += seconds;
      if (session.now > start - 1 && !session.flow.isMarching) stops++;
    };
    session.until(start + hold + 3);
    expect(low).toBeGreaterThan(hold);
    expect(low).toBeLessThan(hold + 0.4);
    expect(stops).toBe(0);
    expect(session.gestures.map(item => item.gesture)).toEqual(['crouch']);
  });

  it('is seen when the feet leave the picture', () => {
    const player = new DrawnPlayer();
    const session = new FlowSession(player).start();
    const start = session.now + 2;
    player.squat = pulse(start, 0.6, 0.6);
    player.areLegsHidden = time => time > start - 0.2 && time < start + 1.2;
    session.until(start + 3);
    expect(session.gestures.map(item => item.gesture)).toEqual(['crouch']);
  });
});

describe('nothing is invented', () => {
  it('while somebody marches for ten minutes', () => {
    const player = new DrawnPlayer(3).march(5, 1000, 140, 0.4, 0.06);
    player.noise = 0.006;
    player.lean = time => 0.12 * Math.sin(time * 1.3);
    expect(new FlowSession(player).start().until(600).gestures).toEqual([]);
  });

  it('while somebody stands, sways and lifts one knee', () => {
    const player = new DrawnPlayer(4);
    player.lean = time => 0.15 * Math.sin(time);
    player.legs = time => [0.6 * Math.max(0, Math.sin(time)), 0];
    const session = new FlowSession(player).start().until(60);
    expect(session.gestures).toEqual([]);
  });

  it('from a picture that is too old', () => {
    const player = new DrawnPlayer();
    const session = new FlowSession(player).start();
    const start = session.now + 1;
    player.lean = pulse(start, 5, 0.7);
    session.until(start - 0.2);
    // The camera delivers old pictures: a lean in them must not move the runner now.
    for (let i = 0; i < 60; i++) {
      const time = start + i / 30;
      expect(session.flow.process(player.pose(time), time + 0.4)).toBeNull();
    }
  });
});

describe('one movement counts once', () => {
  it('a held lean moves one lane', () => {
    const player = new DrawnPlayer();
    const session = leaning(player).start();
    player.lean = pulse(session.now + 1, 3, 0.7);
    session.until(session.now + 6);
    expect(session.gestures.map(item => item.gesture)).toEqual(['right']);
  });

  it('two quick leans to the same side move two lanes', () => {
    const player = new DrawnPlayer();
    const session = leaning(player).start();
    const start = session.now + 1;
    player.lean = sum(pulse(start, 0.05, 0.6, 0.15), pulse(start + 0.5, 0.05, 0.6, 0.15));
    session.until(start + 3);
    expect(session.gestures.map(item => item.gesture)).toEqual(['right', 'right']);
  });

  it('both hands up replace the jump when the player chose that', () => {
    const player = new DrawnPlayer();
    const session = new FlowSession(player);
    session.flow.jump = 'hands';
    session.start();
    const start = session.now + 1;
    const raised = sum(pulse(start, 0.2, 0.8, 0.25), pulse(start + 2, 0.2, 0.8, 0.25));
    player.arms = time => [raised(time), raised(time)];
    player.hops.push(hop(start + 4, 0.5));
    session.until(start + 6);
    expect(session.gestures.map(item => item.gesture)).toEqual(['jump', 'jump']);
  });
});
