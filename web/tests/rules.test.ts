import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Course } from '../src/sim/course';
import { Command, Hazard, RULES, speedAt } from '../src/sim/rules';
import { Run } from '../src/sim/run';
import { replay, Session, type Trace } from '../src/sim/session';

const FILE = '../../Assets/_Project/Tests/Simulation/Fixtures/coin_sprint_v2.txt';
const stored = readFileSync(new URL(FILE, import.meta.url), 'utf8')
  .split(/\r?\n/)
  .filter(line => line && !line.startsWith('#'))
  .map(line => {
    const [seed, digest, coins, mm, cleared, crashed, ticks, trace] = line.split('|') as [string, ...string[]];
    return {
      seed: Number(seed),
      digest: BigInt(digest!),
      coins: Number(coins),
      mm: Number(mm),
      cleared: Number(cleared),
      isCrashed: crashed === '1',
      ticks: Number(ticks),
      trace: trace!.split(',').map(part => part.split(':').map(Number)) as unknown as Trace
    };
  });

/** A course on which the runner meets one kind of obstacle in the middle lane first. */
function courseWith(hazard: Hazard): Course {
  for (let seed = 0; seed < 2000; seed++) {
    const course = new Course(seed);
    if (course.rows[0]!.hazards[1] === hazard) return course;
  }
  throw new Error('No such course.');
}

function runTo(run: Run, mm: number): Run {
  run.apply(Command.PaceStart);
  while (run.mm < mm && !run.isFinished) run.step();
  return run;
}

describe('the same rules as in C# and on the server', () => {
  it('has all forty stored runs', () => expect(stored).toHaveLength(40));

  it.each(stored.map((run, index) => [index, run] as const))('counts stored run %i the same', (_, expected) => {
    expect(new Course(expected.seed).digest()).toBe(expected.digest);
    const run = replay(expected.seed, expected.trace);
    expect([run.coins, run.mm, run.cleared, run.isCrashed, run.tick]).toEqual([
      expected.coins,
      expected.mm,
      expected.cleared,
      expected.isCrashed,
      expected.ticks
    ]);
  });
});

describe('a hit', () => {
  it('ends the run and freezes everything', () => {
    const run = runTo(new Run(courseWith(Hazard.Block)), Infinity);
    expect(run.isCrashed).toBe(true);
    expect(run.obstacle).toBe(Hazard.Block);
    const before = [run.tick, run.mm, run.coins, run.cleared, run.targetLane, run.score];
    for (const command of Object.values(Command)) run.apply(command);
    for (let i = 0; i < 200; i++) run.step();
    expect([run.tick, run.mm, run.coins, run.cleared, run.targetLane, run.score]).toEqual(before);
  });

  it('cannot be passed at the highest speed, wherever a tick begins', () => {
    // A gate is 600 mm deep and the fastest tick 130 mm long. Every phase of the tick has to hit.
    for (let seed = 0; seed < 300; seed++) {
      const course = new Course(seed);
      const run = new Run(course);
      const last = course.rows.findIndex(row => row.mm > 456_000 && row.hazards[1] !== Hazard.None);
      Object.assign(run, { cleared: last, mm: course.rows[last]!.mm - 5000 - (seed % 130) });
      expect(speedAt(run.mm)).toBe(130);
      runTo(run, Infinity);
      expect(run.isCrashed).toBe(true);
      expect(run.cleared).toBe(last);
    }
  });

  it('is avoided by the movement that the obstacle asks for', () => {
    const gate = runTo(new Run(courseWith(Hazard.High)), RULES.firstRowMm - 1000);
    gate.apply(Command.Duck);
    expect(runTo(gate, RULES.firstRowMm + 1600).cleared).toBe(1);
    const hurdle = runTo(new Run(courseWith(Hazard.Low)), RULES.firstRowMm - 1000);
    hurdle.apply(Command.Jump);
    expect(runTo(hurdle, RULES.firstRowMm + 1600).cleared).toBe(1);
  });
});

describe('ducking', () => {
  it('lasts until the player stands, however long', () => {
    const run = new Run(new Course(1));
    run.apply(Command.Duck);
    for (let i = 0; i < 1000; i++) run.step();
    expect(run.isLow).toBe(true);
    run.apply(Command.DuckEnd);
    expect(run.isLow).toBe(false);
  });

  it('ends under a gate with a hit when the player stands up too early', () => {
    const run = runTo(new Run(courseWith(Hazard.High)), RULES.firstRowMm - 1000);
    run.apply(Command.Duck);
    runTo(run, RULES.firstRowMm - 100);
    run.apply(Command.DuckEnd);
    run.step();
    expect(run.isCrashed).toBe(true);
  });
});

describe('a session', () => {
  it('writes a trace that replays to the same result', () => {
    const session = new Session(858993458);
    session.setMarching(true);
    for (let i = 0; !session.run.isFinished; i++) {
      if (i % 40 === 7) session.press(((i * 7) % 3) + 1 === 3 ? Command.Jump : Command.Left);
      session.setDucking(i % 90 > 60);
      session.advance(1 / 60);
    }
    const counted = replay(858993458, session.trace);
    expect([counted.tick, counted.coins, counted.mm]).toEqual([session.run.tick, session.run.coins, session.run.mm]);
  });

  it('takes no command after the hit', () => {
    const session = new Session(courseWith(Hazard.Block).seed);
    session.setMarching(true);
    while (!session.run.isFinished) session.advance(0.1);
    const { length } = session.trace;
    expect(session.press(Command.Jump)).toBe(false);
    expect(session.trace).toHaveLength(length);
    const { secondsLeft } = session;
    session.advance(5);
    expect(session.secondsLeft).toBe(secondsLeft);
  });

  it('starts from nothing every time', () => {
    const first = new Session(5);
    first.setMarching(true);
    while (!first.run.isFinished) first.advance(0.1);
    const again = new Session(5);
    expect([again.run.tick, again.run.mm, again.run.coins, again.run.cleared]).toEqual([0, 0, 0, 0]);
    expect([again.trace.length, again.run.isMoving, again.run.isLow, again.issue]).toEqual([0, false, false, null]);
  });

  it('stands still during a pause and reports one that is too long', () => {
    const session = new Session(5);
    session.setMarching(true);
    session.advance(0.2);
    const { tick } = session.run;
    session.isPaused = true;
    for (let i = 0; i < 61; i++) session.advance(1);
    expect(session.press(Command.Jump)).toBe(false);
    expect([session.run.tick, session.issue]).toEqual([tick, 'paused-too-long']);
  });

  it('does not run on without the player when the computer hangs', () => {
    const session = new Session(5);
    session.setMarching(true);
    session.advance(10);
    expect(session.run.tick).toBeLessThanOrEqual(13);
  });
});
