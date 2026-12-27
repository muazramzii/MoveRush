import { describe, expect, it } from 'vitest';
import { Game, type GameEvent, type Phase } from '../src/game/game';
import { MotionFlow } from '../src/motion/flow';
import { motionSettings } from '../src/motion/settings';
import { Course } from '../src/sim/course';
import { Command, Hazard, RULES } from '../src/sim/rules';
import { DrawnPlayer, hop, pulse, sum } from './drawn-player';

const RATE = 60;

/** A course that hits a runner who does nothing at its first row. */
const deadly = (() => {
  for (let seed = 0; ; seed++) if (new Course(seed).rows[0]!.hazards[1] !== Hazard.None) return seed;
})();

class Table {
  readonly game: Game;
  readonly events: GameEvent[] = [];
  readonly phases: Phase[] = [];
  now = 0;

  constructor(readonly player = new DrawnPlayer()) {
    const settings = motionSettings();
    this.game = new Game(new MotionFlow(settings), settings);
    this.game.onEvent = event => {
      this.events.push(event);
      if (event.type === 'phase') this.phases.push(event.phase);
    };
  }

  /** Sixty drawn pictures a second, with a pose for every second one. */
  until(end: number | (() => boolean), patience = 200): this {
    const limit = typeof end === 'number' ? end : this.now + patience;
    for (let i = 0; this.now < limit && !(typeof end === 'function' && end()); i++) {
      if (i % 2 === 0) this.game.see(this.player.pose(this.now), this.now + 0.03);
      this.game.update(this.now);
      this.now += 1 / RATE;
    }
    return this;
  }

  phase(phase: Phase): this {
    this.until(() => this.game.phase === phase);
    expect(this.game.phase).toBe(phase);
    return this;
  }

  /** Measured and practised, on the way into a run. */
  withCamera(seed = deadly): this {
    this.game.flow.setCamera(true);
    this.game.play(seed, 'camera', this.now);
    this.until(() => this.game.flow.stage === 'practice');
    this.game.flow.endPractice();
    expect(this.game.isWaitingForPlayer).toBe(true);
    this.game.go();
    return this.phase('playing');
  }
}

const snapshot = ({ session }: Game) => {
  const { run, trace, secondsLeft } = session!;
  return [run.tick, run.mm, run.coins, run.cleared, run.score, run.targetLane, trace.length, secondsLeft];
};

describe.each(['keyboard', 'camera'] as const)('a hit in a run with the %s', input => {
  const crash = () => {
    const table = new Table();
    if (input === 'camera') table.withCamera();
    else table.game.play(deadly, 'keyboard', 0);
    return table.phase('crashed');
  };

  it('stops the world, the time and the score at once', () => {
    const table = crash();
    const before = snapshot(table.game);
    table.player.lean = pulse(table.now + 0.1, 0.2, 0.7);
    table.player.hops.push(hop(table.now + 1, 0.5));
    for (const command of Object.values(Command)) table.game.key(command);
    table.until(table.now + 4);
    expect(snapshot(table.game)).toEqual(before);
    expect(table.phases.slice(-2)).toEqual(['crashed', 'result']);
    expect(table.phases.filter(phase => phase === 'crashed')).toHaveLength(1);
  });

  it('is followed by a run that starts from nothing, twenty times', () => {
    const table = crash();
    const first = snapshot(table.game);
    for (let round = 0; round < 20; round++) {
      table.phase('result');
      table.game.play(deadly, input, table.now);
      expect(table.game.session!.run.tick).toBe(0);
      expect(table.game.session!.trace).toHaveLength(0);
      table.phase('countdown').phase('playing').phase('crashed');
      expect(snapshot(table.game)).toEqual(first);
    }
    expect(table.phases.filter(phase => phase === 'crashed')).toHaveLength(21);
  });
});

describe('a run with the camera', () => {
  it('waits for the player before the first countdown', () => {
    const table = new Table();
    const { game, player } = table;
    game.flow.setCamera(true);
    game.play(deadly, 'camera', 0);
    game.go();
    table.until(() => game.flow.stage === 'practice');
    game.flow.endPractice();
    table.until(table.now + 20);
    expect(game.phase).toBe('setup');
    const up = pulse(table.now + 0.5, 1.5, 0.8, 0.25);
    player.arms = time => [up(time), up(time)];
    table.until(() => table.events.some(event => event.type === 'confirm'));
    game.go();
    table.phase('countdown').phase('playing');
  });

  it('needs no second measuring for the next run', () => {
    const table = new Table().withCamera().phase('result');
    const start = table.now;
    table.game.play(deadly, 'camera', start);
    table.phase('playing');
    expect(table.now - start).toBeLessThan(4.5);
  });

  it('stands still while the player is away, also in the middle of a crouch', () => {
    const table = new Table().withCamera();
    const { player, game } = table;
    const start = table.now + 0.3;
    player.squat = pulse(start, 1, 0.6);
    player.isHidden = time => time > start + 0.8 && time < start + 3;
    table.until(start + 0.7);
    expect(game.session!.run.isLow).toBe(true);
    table.phase('lost');
    const before = snapshot(game);
    table.until(start + 3);
    expect(snapshot(game)).toEqual(before);
    table.phase('countdown').phase('playing').until(table.now + 0.1);
    expect(game.session!.run.isLow).toBe(false);
  });

  it('counts a key only as help and never for the board', () => {
    const table = new Table().withCamera();
    table.until(table.now + 0.5);
    table.game.key(Command.Left);
    expect(table.game.session!.issue).toBe('input-changed');
  });

  it('follows the marching when the player chose that', () => {
    const table = new Table();
    table.game.isAlwaysRunning = false;
    table.withCamera();
    table.until(table.now + 1);
    expect(table.game.session!.run.mm).toBe(0);
    table.player.march(table.now, 1000, 130);
    table.until(table.now + 2);
    expect(table.game.session!.run.mm).toBeGreaterThan(4000);
  });
});

describe('a run with the keyboard', () => {
  it('pauses and goes on after a countdown', () => {
    const table = new Table();
    table.game.play(deadly, 'keyboard', 0);
    table.phase('playing').until(table.now + 1);
    table.game.pause();
    const before = snapshot(table.game);
    table.until(table.now + 30);
    expect(snapshot(table.game)).toEqual(before);
    table.game.resume(table.now);
    const resumed = table.now;
    table.phase('playing');
    expect(table.now - resumed).toBeCloseTo(3, 1);
    expect(table.events.filter(event => event.type === 'count')).toHaveLength(6);
  });

  it('ducks for as long as the key is down', () => {
    const table = new Table();
    table.game.play(deadly, 'keyboard', 0);
    table.phase('playing');
    table.game.duck(true);
    table.until(table.now + 2);
    expect(table.game.session!.run.isLow).toBe(true);
    table.game.duck(false);
    table.until(table.now + 0.1);
    expect(table.game.session!.run.isLow).toBe(false);
  });

  it('ends after two minutes without a hit when nothing is in the way', () => {
    const table = new Table();
    table.game.play(deadly, 'keyboard', 0);
    const { run } = table.game.session!;
    Object.assign(run, { cleared: 9999 });
    table.phase('result');
    expect([run.tick, run.isCrashed]).toEqual([RULES.durationTicks, false]);
    expect(table.phases).not.toContain('crashed');
  });
});

describe('both hands held up', () => {
  const raised = (start: number, hold: number) => {
    const up = pulse(start, hold, 0.8, 0.25);
    return (time: number) => [up(time), up(time)] as const;
  };

  it('press the main button after a run', () => {
    const table = new Table().withCamera().phase('result');
    table.player.arms = raised(table.now + 0.5, 1.5);
    table.until(table.now + 3);
    expect(table.events.filter(event => event.type === 'confirm')).toHaveLength(1);
  });

  it('press nothing when they were already up, for a moment only, or alone', () => {
    const table = new Table().withCamera();
    table.player.arms = raised(table.now, 60);
    table.phase('result').until(table.now + 4);
    const start = table.now + 1;
    const up = sum(pulse(start, 0.5, 0.8, 0.25), pulse(start + 2, 0.5, 0.8, 0.25));
    table.player.arms = time => [up(time), up(time)];
    table.until(start + 4);
    table.player.arms = () => [0.8, 0];
    table.until(start + 8);
    expect(table.events.filter(event => event.type === 'confirm')).toHaveLength(0);
  });
});

describe('going back to the movements', () => {
  it('takes back that the player wanted to run', () => {
    const table = new Table();
    table.game.flow.setCamera(true);
    table.game.play(deadly, 'camera', table.now);
    table.until(() => table.game.flow.stage === 'practice');
    table.game.flow.endPractice();
    table.game.go();
    table.game.practise();
    expect(table.game.flow.stage).toBe('practice');
    table.until(table.now + 1);
    table.game.flow.endPractice();
    table.until(table.now + 3);
    expect([table.game.phase, table.game.isWaitingForPlayer]).toEqual(['setup', true]);
  });
});

describe('a computer that stands still for a moment', () => {
  /** No picture is drawn and no pose arrives for a while. */
  const stall = (table: Table, seconds: number) => {
    table.now += seconds;
    table.game.update(table.now);
  };

  it('does not take the player for lost', () => {
    const table = new Table().withCamera();
    stall(table, 0.7);
    expect(table.game.phase).toBe('playing');
    table.until(table.now + 1);
    expect(table.phases).not.toContain('lost');
  });

  it('still notices that nobody is there afterwards', () => {
    const table = new Table().withCamera();
    const { now } = table;
    table.player.isHidden = time => time > now;
    stall(table, 0.7);
    table.until(() => table.game.phase === 'lost', 1);
    expect(table.game.phase).toBe('lost');
  });
});
