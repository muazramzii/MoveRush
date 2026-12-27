import type { Signals } from './body';
import { aboveSway, type MotionSettings } from './settings';

const SHOULDER_SHARE = 0.6;
/** Halfway up is up. Somebody who has moved away from the camera never comes back to the old height. */
const UP_AGAIN = 0.5;

/** How fast the hips and the shoulders go up, in upper bodies per second. */
export interface Climb {
  readonly hips: number;
  readonly shoulders: number;
}

/** Down from the moment the body sinks until it is up again, however long. Bending the knees or the back both count. */
export class CrouchDetector {
  isHeld = false;
  private readonly enter: number;
  private lowSince = NaN;
  private sinkingSince = NaN;
  /** How low the hips and the shoulders have been in this duck. */
  private deepest = { hips: 0, back: 0 };

  constructor(
    private readonly settings: MotionSettings,
    sway: number
  ) {
    this.enter = aboveSway(settings.crouchEnter, sway);
  }

  reset(): void {
    this.isHeld = false;
    this.deepest = { hips: 0, back: 0 };
    this.interrupt();
  }

  interrupt(): void {
    this.lowSince = this.sinkingSince = NaN;
  }

  /** Call it for every pose, also when nothing else can begin. */
  release(body: Signals): void {
    if (!this.isHeld) return;
    const { bowEnter, bowExit, crouchEnter, crouchExit } = this.settings;
    const { deepest } = this;
    deepest.hips = Math.max(deepest.hips, -body.rise);
    deepest.back = Math.max(deepest.back, bowOf(body));
    const isUp = (low: number, most: number, exit: number, enter: number) => low <= clamp(most * UP_AGAIN, exit, enter);
    if (isUp(-body.rise, deepest.hips, crouchExit, crouchEnter) && isUp(bowOf(body), deepest.back, bowExit, bowEnter)) this.reset();
  }

  /** Low enough for long enough. */
  update(body: Signals, time: number): boolean {
    if (this.isHeld) return false;
    const isBent = -body.rise >= this.enter && -body.shoulderRise >= this.enter * SHOULDER_SHARE;
    if (!isBent && bowOf(body) < this.settings.bowEnter) {
      this.lowSince = NaN;
      return false;
    }
    if (Number.isNaN(this.lowSince)) this.lowSince = time;
    this.isHeld = time - this.lowSince >= this.settings.crouchHold;
    return this.isHeld;
  }

  /**
   * On the way down already. Knees that bend a little for a jump stop earlier. Those that bend by 0.35 or more count as
   * a duck until the jump.
   */
  foresee(body: Signals, { hips, shoulders }: Climb, time: number): boolean {
    if (this.isHeld) return false;
    const { sinkAhead, sinkEnter, sinkHold, sinkStart } = this.settings;
    const deepest = Math.min(-body.rise - hips * sinkAhead, -body.shoulderRise - shoulders * sinkAhead);
    const bow = bowOf(body) - shoulders * sinkAhead;
    if (bowOf(body) < sinkStart || Math.max(deepest, bow) < sinkEnter) {
      this.sinkingSince = NaN;
      return false;
    }
    if (Number.isNaN(this.sinkingSince)) this.sinkingSince = time;
    this.isHeld = time - this.sinkingSince >= sinkHold;
    return this.isHeld;
  }
}

/**
 * How far the shoulders are down, without what a lean to the side takes away. They also sink in the picture when somebody
 * moves away from the camera, but then the feet come up.
 */
function bowOf({ shoulderRise, lean, feetRise }: Signals): number {
  const upright = Math.sqrt(Math.max(1 - lean * lean, 0));
  return -shoulderRise - (1 - upright) - Math.max(feetRise, 0);
}

const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most);
