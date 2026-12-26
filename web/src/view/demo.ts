import type { PracticeMove } from '../motion/flow';
import type { JumpStyle, LaneStyle } from '../motion/settings';
import type { Action } from './runner';

/** A movement that the runner shows to the player. `hands` is the sign to begin. */
export interface Demo {
  readonly move: PracticeMove | 'hands';
  readonly jump: JumpStyle;
  readonly lanes: LaneStyle;
}

/** How the runner stands at a moment of the demonstration, seen from the front as in a mirror. */
export interface Shown {
  readonly action: Action;
  /** Metres to the right on the screen. */
  readonly x: number;
  readonly tilt: number;
}

/** Seconds from one time to the next, and of standing still before each. */
const CYCLE = 2.6;
const REST = 0.8;
const HOP = 0.62;
/** A small hop is enough for the camera, so the runner does not show a leap. */
const HOP_HEIGHT = 0.3;
const STEP = 0.62;
/** Running on the spot, in metres for each second. */
const JOG = 5.6;

const smooth = (share: number) => {
  const inside = Math.min(Math.max(share, 0), 1);
  return inside * inside * (3 - 2 * inside);
};

/** Shows a movement again and again, with a rest between. */
export function demonstrate({ move, jump, lanes }: Demo, time: number): Shown {
  const now = time % CYCLE;
  const still: Action = { kind: 'waiting', progress: time };
  const at = (action: Action, x = 0, tilt = 0): Shown => ({ action, x, tilt });
  const isHeld = now >= REST && now < CYCLE - 0.4;
  switch (move) {
    case 'left':
    case 'right': {
      const side = move === 'left' ? -1 : 1;
      const out = smooth((now - REST) / 0.4) * smooth((CYCLE - 0.1 - now) / 0.4);
      // Seen from the front, the runner's own right is on the left.
      if (lanes === 'lean') return at(still, 0, -side * out);
      const isOnTheWay = out > 0.02 && out < 0.98;
      return at(isOnTheWay ? { kind: 'running', progress: time * JOG, energy: 0.4 } : still, side * STEP * out);
    }
    case 'jump': {
      if (jump === 'hands') return at(isHeld ? { kind: 'raising', progress: time } : still);
      const progress = (now - REST) / HOP;
      return at(progress >= 0 && progress < 1 ? { kind: 'jumping', progress, energy: HOP_HEIGHT } : still);
    }
    case 'crouch':
      return at(isHeld ? { kind: 'squatting', progress: time } : still);
    case 'march':
      return at({ kind: 'running', progress: time * JOG, energy: 0.6 });
    case 'hands':
      return at(isHeld ? { kind: 'raising', progress: time } : still);
  }
}
