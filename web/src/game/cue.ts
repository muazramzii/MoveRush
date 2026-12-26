import { Command, Hazard, RULES } from '../sim/rules';
import type { Run } from '../sim/run';
import type { Input } from './game';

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
 * Seconds before the middle of an obstacle at which to move. A jump lasts 0.7 seconds, so it must come neither too late
 * nor too early. A whole body needs longer to begin than a finger, and the camera a quarter of a second to see it.
 */
const NOW = { step: 2, duck: 1.5, jump: { camera: 1.02, keyboard: 0.8 } };

/** Tells somebody in training what to do about the next obstacle, from the lane they are in, until it is behind them. */
export function cueOf(run: Run, input: Input): Cue | null {
  const row = run.course.rows[run.cleared];
  if (!row || run.missed.has(row)) return null;
  const seconds = (row.mm - run.mm) / (run.speed * RULES.tickRate);
  if (seconds > ANNOUNCED) return null;
  const lane = run.targetLane;
  const hazard = row.hazards[lane];
  if (run.mm > row.mm + (hazard === Hazard.Block ? RULES.blockHalfDepthMm : RULES.gateHalfDepthMm)) return null;
  switch (hazard) {
    case Hazard.Block:
      return { command: row.guide < lane ? Command.Left : Command.Right, isNow: seconds <= NOW.step };
    case Hazard.Low:
      // The word goes away with the jump, and comes back when that was too early.
      return run.isAirborne ? null : { command: Command.Jump, isNow: seconds <= NOW.jump[input] };
    case Hazard.High:
      return { command: Command.Duck, isNow: seconds <= NOW.duck };
    default:
      return null;
  }
}
