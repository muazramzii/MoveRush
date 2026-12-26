import { describe, expect, it } from 'vitest';
import { cueOf, type Cue } from '../src/game/cue';
import type { Input } from '../src/game/game';
import { Course } from '../src/sim/course';
import { RULE_SETS } from '../src/sim/modes';
import { Command, RULES } from '../src/sim/rules';
import { Run } from '../src/sim/run';

/** Someone who only does what the words say, and needs a moment before the runner moves. */
class Pupil {
  readonly run = new Run(new Course(1, RULE_SETS.training));
  readonly cues: Cue[] = [];
  private readonly plan: { at: number; command: Command }[] = [];
  private last: Cue | null = null;

  /** The delay is in seconds, from the word to the movement of the runner. */
  constructor(
    private readonly delay: number,
    private readonly input: Input = 'camera'
  ) {
    this.run.apply(Command.PaceStart);
  }

  finish(): this {
    const { run } = this;
    while (!run.isFinished) {
      const cue = cueOf(run, this.input);
      if (cue?.command !== this.last?.command || cue?.isNow !== this.last?.isNow) this.react(cue);
      this.last = cue;
      for (const { command } of this.plan.filter(({ at }) => at === run.tick)) run.apply(command);
      run.step();
    }
    return this;
  }

  private react(cue: Cue | null): void {
    if (cue) this.cues.push(cue);
    const at = this.run.tick + Math.round(this.delay * RULES.tickRate);
    if (cue?.isNow) this.plan.push({ at, command: cue.command });
    // Whoever is low stays low for as long as the word is there.
    if (!cue && this.last?.command === Command.Duck) this.plan.push({ at, command: Command.DuckEnd });
  }
}

describe('the words of a training', () => {
  // People begin after a third of a second or more, and the camera needs another quarter to see a jump.
  it.each([
    [0.4, 'camera'],
    [0.6, 'camera'],
    [0.75, 'camera'],
    [0.9, 'camera'],
    [0.2, 'keyboard'],
    [0.4, 'keyboard'],
    [0.65, 'keyboard']
  ] as const)('come in time for somebody who needs %f seconds with the %s', (delay, input) => {
    const { run } = new Pupil(delay, input).finish();
    expect([run.cleared, run.missed.size]).toEqual([12, 0]);
  });

  it('announce every movement before it is time', () => {
    const { cues } = new Pupil(0.6).finish();
    expect(cues.map(cue => cue.isNow)).toEqual(Array.from({ length: 24 }, (_, index) => index % 2 === 1));
    expect(cues.filter(cue => cue.isNow).map(cue => cue.command)).toEqual(
      [1, 2, 2, 1, 3, 3, 4, 4, 1, 3, 2, 4]
    );
  });

  it('lead back to the route from the lane in which the runner is', () => {
    const run = new Run(new Course(1, RULE_SETS.training));
    run.apply(Command.Right);
    run.apply(Command.PaceStart);
    let cue: Cue | null = null;
    while (!cue) {
      run.step();
      cue = cueOf(run, 'camera');
    }
    expect(cue.command).toBe(Command.Left);
  });

  it('say nothing after a hit, nor about an obstacle that is far away', () => {
    const run = new Run(new Course(1, RULE_SETS.training));
    expect(cueOf(run, 'camera')).toBeNull();
    run.apply(Command.PaceStart);
    while (run.missed.size === 0) run.step();
    expect(cueOf(run, 'camera')).toBeNull();
  });
});
