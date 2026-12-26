import { describe, expect, it } from 'vitest';
import { Course, type Row } from '../src/sim/course';
import { MODES, RULE_SETS, type Mode } from '../src/sim/modes';
import { Command, Hazard, RULES } from '../src/sim/rules';
import { Run } from '../src/sim/run';
import { Session } from '../src/sim/session';

const SEEDS = Array.from({ length: 60 }, (_, index) => index * 7919 + 3);
const courseOf = (seed: number, mode: Mode) => new Course(seed, RULE_SETS[mode]);

/** Follows the route like a player who sees everything and moves in time. */
class Pilot {
  readonly run: Run;
  private isDown = false;

  constructor(seed: number, mode: Mode) {
    this.run = new Run(courseOf(seed, mode));
    this.run.apply(Command.PaceStart);
  }

  step(): void {
    const { run } = this;
    const row = run.course.rows[run.cleared];
    const ticks = row ? (row.mm - run.mm) / run.speed : Infinity;
    if (row && ticks < 45 && run.targetLane !== row.guide) run.apply(row.guide < run.targetLane ? Command.Left : Command.Right);
    const ahead = row?.hazards[row.guide];
    if (ahead === Hazard.Low && ticks < 12 && ticks > 0 && !run.isAirborne) run.apply(Command.Jump);
    const wantsDown = ahead === Hazard.High && ticks < 25;
    if (wantsDown !== this.isDown) run.apply(wantsDown ? Command.Duck : Command.DuckEnd);
    this.isDown = wantsDown;
    run.step();
  }
}

const kindsIn = (row: Row) => new Set(row.hazards.filter(hazard => hazard !== Hazard.None));

describe('every way to play', () => {
  it.each(MODES)('can be run without a hit: %s', mode => {
    for (const seed of SEEDS.slice(0, 20)) {
      const pilot = new Pilot(seed, mode);
      for (let i = 0; i < 20_000 && !pilot.run.isFinished; i++) pilot.step();
      expect([seed, pilot.run.isCrashed, pilot.run.missed.size]).toEqual([seed, false, 0]);
    }
  });

  it.each(MODES)('never closes all lanes and gives time to answer: %s', mode => {
    const { rules } = courseOf(1, mode);
    for (const seed of SEEDS) {
      const course = courseOf(seed, mode);
      for (let mm = 0; mm < 4_000_000; mm += 100_000) course.extendFrom(mm);
      course.rows.forEach((row, index) => {
        expect(row.hazards[row.guide]).not.toBe(Hazard.Block);
        const before = course.rows[index - 1];
        if (!before) return;
        expect(Math.abs(row.guide - before.guide)).toBeLessThanOrEqual(1);
        // Counted with the speed at the end. The challenge becomes a tenth faster at a few places at once.
        expect((row.mm - before.mm) / rules.speedAt(row.mm)).toBeGreaterThan(RULES.minRowTicks * 0.9);
      });
    }
  });
});

describe('an endless run', () => {
  it('shows every kind of obstacle beside the route before it is on the route', () => {
    for (const seed of SEEDS) {
      const seen = new Set<Hazard>();
      for (const row of courseOf(seed, 'quick').rows.slice(0, 9)) {
        const ahead = row.hazards[row.guide]!;
        if (ahead !== Hazard.None) {
          expect(seen).toContain(ahead);
          // The first one on the route can be passed on both sides as well.
          expect([...kindsIn(row)]).toEqual([ahead]);
          expect(row.hazards.filter(hazard => hazard === Hazard.None)).toHaveLength(2);
        }
        kindsIn(row).forEach(kind => seen.add(kind));
      }
      expect(seen.size).toBe(3);
    }
  });

  it('asks for one movement at a time during the first twenty seconds', () => {
    for (const seed of SEEDS) {
      const pilot = new Pilot(seed, 'quick');
      const { rows } = pilot.run.course;
      while (pilot.run.tick < 20 * RULES.tickRate) pilot.step();
      for (let i = 1; i <= pilot.run.cleared; i++) {
        const [before, row] = [rows[i - 1]!, rows[i]!];
        const moves = Number(before.guide !== row.guide) + Number(row.hazards[row.guide] !== Hazard.None);
        expect(moves).toBeLessThanOrEqual(1);
      }
    }
  });

  it('becomes faster in small steps and never too fast', () => {
    const { speedAt } = RULE_SETS.quick;
    let last = speedAt(0);
    expect(last).toBe(100);
    for (let mm = 0; mm < 50_000_000; mm += 1000) {
      const speed = speedAt(mm);
      expect(speed - last).toBeGreaterThanOrEqual(0);
      expect(speed - last).toBeLessThanOrEqual(1);
      last = speed;
    }
    expect(last).toBeLessThanOrEqual(160);
    // After two minutes it is as fast as the end of the challenge at the most.
    expect(speedAt(700_000)).toBeLessThanOrEqual(135);
  });

  it('goes on for as long as the player does', () => {
    const pilot = new Pilot(5, 'quick');
    for (let i = 0; i < 20 * 60 * RULES.tickRate; i++) pilot.step();
    const { run } = pilot;
    expect([run.isFinished, run.isCrashed]).toEqual([false, false]);
    expect(run.course.rows.at(-1)!.mm - run.mm).toBeGreaterThan(150_000);
    expect(run.pace).toBeGreaterThan(145);
  });

  it('draws the same course however the runner gets there', () => {
    const slow = courseOf(9, 'quick');
    for (let mm = 0; mm < 900_000; mm += 137) slow.extendFrom(mm);
    const quick = courseOf(9, 'quick');
    quick.extendFrom(900_000);
    expect(quick.rows.slice(0, 500)).toEqual(slow.rows.slice(0, 500));
    expect(quick.coins.slice(0, 2000)).toEqual(slow.coins.slice(0, 2000));
  });

  it('slows down while the camera cannot keep up, without a jolt', () => {
    const pilot = new Pilot(5, 'quick');
    const { run } = pilot;
    for (let i = 0; i < 10_000; i++) pilot.step();
    const before = run.pace;
    expect(before).toBeGreaterThan(120);
    const paces = [before];
    const go = (ticks: number) => {
      for (let i = 0; i < ticks; i++) {
        pilot.step();
        paces.push(run.pace);
      }
    };
    run.isHeldBack = true;
    go(200);
    expect(run.pace).toBe(105);
    run.isHeldBack = false;
    go(600);
    expect(run.pace).toBeGreaterThanOrEqual(before);
    paces.slice(1).forEach((pace, index) => expect(Math.abs(pace - paces[index]!)).toBeLessThanOrEqual(1));
  });
});

describe('a timed run', () => {
  it.each([['timed60', 60], ['timed120', 120]] as const)('%s ends after %i seconds', (mode, seconds) => {
    const session = new Session(4, mode);
    expect(session.secondsLeft).toBe(seconds);
    const pilot = new Pilot(4, mode);
    while (!pilot.run.isFinished) pilot.step();
    expect(pilot.run.tick).toBe(seconds * RULES.tickRate);
  });

  it('ends with the first hit as well', () => {
    const run = new Run(courseOf(4, 'timed60'));
    run.apply(Command.PaceStart);
    while (!run.isFinished) run.step();
    expect(run.isCrashed).toBe(true);
  });

  it('has the course and the speed of the challenge', () => {
    for (const mode of ['timed60', 'timed120'] as const) expect(courseOf(77, mode).digest()).toBe(new Course(77).digest());
  });
});

describe('training', () => {
  const idle = () => {
    const run = new Run(courseOf(1, 'training'));
    run.apply(Command.PaceStart);
    return run;
  };

  it('is over after twelve movements', () => {
    const pilot = new Pilot(1, 'training');
    while (!pilot.run.isFinished) pilot.step();
    expect([pilot.run.cleared, pilot.run.missed.size, pilot.run.isCrashed]).toEqual([12, 0, false]);
    expect(pilot.run.tick / RULES.tickRate).toBeLessThan(45);
  });

  it('goes on after a hit, more slowly, and brings the movement back once', () => {
    const run = idle();
    while (run.missed.size === 0) run.step();
    expect(run.isFinished).toBe(false);
    expect(run.speed).toBeLessThan(run.pace);
    expect(run.course.rows).toHaveLength(13);
    for (let i = 0; i < 40; i++) run.step();
    expect(run.speed).toBe(run.pace);
    expect(run.missed.size).toBe(1);
  });

  it('ends even for somebody who does nothing', () => {
    const run = idle();
    for (let i = 0; i < 20_000 && !run.isFinished; i++) run.step();
    expect([run.isFinished, run.isCrashed]).toEqual([true, false]);
    expect(run.cleared).toBeLessThanOrEqual(24);
  });

  it('asks for all four movements in every lane', () => {
    const { rows } = courseOf(1, 'training');
    expect(new Set(rows.map(row => row.guide))).toEqual(new Set([0, 1, 2]));
    for (const row of rows) expect(row.hazards.filter(hazard => hazard === Hazard.None).length).toBeLessThanOrEqual(1);
  });
});
