import { Command, Hazard, RULES } from '../sim/rules';
import type { Run } from '../sim/run';

export type CueCommand = typeof Command.Left | typeof Command.Right | typeof Command.Jump | typeof Command.Duck;

/** The movement that the next obstacle asks for. */
export interface Cue {
  readonly command: CueCommand;
  /** Whether the time to move has come. Before that, the player only gets ready. */
  readonly isNow: boolean;
}

/** Seconds before an obstacle at which it is announced. */
const ANNOUNCED = 2.3;
/**
 * Seconds before the middle of an obstacle at which to move. People need about half a second to begin and the
 * camera a quarter to see it. A jump lasts 0.7 seconds, so it must not come too early either.
 */
const NOW = { step: 2, jump: 1.15, duck: 1.5 };

/** Tells somebody in training what to do about the next obstacle, from the lane they are in. */
export function cueOf(run: Run): Cue | null {
  const row = run.course.rows[run.cleared];
  if (!row || run.missed.has(row)) return null;
  const seconds = (row.mm - run.mm) / (run.speed * RULES.tickRate);
  if (seconds > ANNOUNCED || seconds < 0) return null;
  const lane = run.targetLane;
  switch (row.hazards[lane]) {
    case Hazard.Block:
      return { command: row.guide < lane ? Command.Left : Command.Right, isNow: seconds <= NOW.step };
    case Hazard.Low:
      return { command: Command.Jump, isNow: seconds <= NOW.jump };
    case Hazard.High:
      return { command: Command.Duck, isNow: seconds <= NOW.duck };
    default:
      return null;
  }
}
