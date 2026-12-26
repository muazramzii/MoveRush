import { Course } from './course';
import { RULE_SETS, type Mode } from './modes';
import { Command, RULES } from './rules';
import { Run } from './run';

export type Trace = readonly (readonly [tick: number, command: Command])[];

/** Why a run no longer counts for the board. It can still be played on. */
export type RankingIssue = 'paused-too-long' | 'input-changed' | 'too-many-commands';

const MAX_COMMANDS = 2000;
const MAX_PER_TICK = 4;
const LONGEST_PAUSE = 60;
/** A computer that hangs must not run on without the player. The rest counts as a pause. */
const LONGEST_STEP = 0.25;
const TICK = 1 / RULES.tickRate;

/** Plays a run in real time and writes down every command with its tick, so that it can be recounted. */
export class Session {
  readonly run: Run;
  issue: RankingIssue | null = null;
  isPaused = false;
  private readonly entries: [number, Command][] = [];
  private waiting = 0;
  private pausedFor = 0;
  private isDucking = false;

  constructor(seed: number, mode: Mode = 'ranked') {
    this.run = new Run(new Course(seed, RULE_SETS[mode]));
  }

  get mode(): Mode {
    return this.run.course.rules.mode;
  }

  get trace(): Trace {
    return this.entries;
  }

  get seconds(): number {
    return this.run.tick * TICK;
  }

  /** Infinite for a run that ends in another way. */
  get secondsLeft(): number {
    return (this.run.course.rules.ticks - this.run.tick) * TICK;
  }

  /** How much of the next tick is over, for smooth drawing between two ticks. */
  get tickProgress(): number {
    return this.run.isFinished || this.isPaused ? 0 : this.waiting / TICK;
  }

  press(command: Command): boolean {
    if (this.isPaused || this.run.isFinished) return false;
    const { entries } = this;
    if (entries.length >= MAX_COMMANDS) {
      // Nobody can recount the run from here on, but the player keeps the control.
      this.report('too-many-commands');
    } else {
      if (entries[entries.length - MAX_PER_TICK]?.[0] === this.run.tick) return false;
      entries.push([this.run.tick, command]);
    }
    this.run.apply(command);
    return true;
  }

  setMarching(marching: boolean): void {
    if (marching !== this.run.isMoving) this.press(marching ? Command.PaceStart : Command.PaceStop);
  }

  setDucking(ducking: boolean): void {
    if (ducking !== this.isDucking && this.press(ducking ? Command.Duck : Command.DuckEnd)) {
      this.isDucking = ducking;
    }
  }

  /** The body and the keyboard have boards of their own, so a run may not change between them. */
  reportInputChange(): void {
    if (this.run.tick > 0 && !this.run.isFinished) this.report('input-changed');
  }

  advance(seconds: number): void {
    if (this.run.isFinished || !(seconds > 0)) return;
    const played = this.isPaused ? 0 : Math.min(seconds, LONGEST_STEP);
    this.pausedFor += seconds - played;
    if (this.pausedFor > LONGEST_PAUSE) this.report('paused-too-long');
    this.waiting += played;
    // A finished run ignores further steps, so the hit is the last thing that happens.
    for (; this.waiting >= TICK; this.waiting -= TICK) this.run.step();
  }

  private report(issue: RankingIssue): void {
    this.issue ??= issue;
  }
}

/** Plays the trace of a ranked run again from the first tick, as the server does. */
export function replay(seed: number, trace: Trace): Run {
  const run = new Run(new Course(seed));
  let next = 0;
  while (!run.isFinished) {
    for (let entry = trace[next]; entry && entry[0] === run.tick; entry = trace[++next]) run.apply(entry[1]);
    run.step();
  }
  return run;
}
