import type { Signals } from './body';
import type { MotionSettings } from './settings';

const HEIGHT = 0.12;
const LEAN = 0.16;
const STILL_RADIUS = 0.15;
/** How much further than the average a single pose may be. */
const SWING = 2.5;

/** Waits until the player stands or jogs upright, so that a run never starts in the middle of a movement. */
export class NeutralStance {
  isOverdue = false;
  /** Where the player stands, once they stand neutral. */
  side = 0;
  private waitingSince = NaN;
  private stillSince = NaN;
  private stillSide = 0;
  private averageSince = NaN;
  private firstSide = 0;
  private sums = { side: 0, lean: 0, rise: 0, poses: 0 };

  constructor(private readonly settings: MotionSettings) {}

  get isWaiting(): boolean {
    return !Number.isNaN(this.waitingSince);
  }

  reset(): void {
    this.waitingSince = this.stillSince = this.averageSince = NaN;
    this.isOverdue = false;
  }

  add(body: Signals, offset: number, time: number): boolean {
    if (!this.isWaiting) this.waitingSince = time;
    const upright = this.isUpright(body.side + offset, body.lean, body.rise);
    if (this.isStill(body.side, upright, time) || this.isJogging(body, offset, time)) return true;
    this.isOverdue = !upright && time - this.waitingSince >= this.settings.neutralPatience;
    return false;
  }

  private isUpright(side: number, lean: number, rise: number): boolean {
    return Math.abs(lean) <= LEAN && Math.abs(rise) <= HEIGHT && Math.abs(side) <= this.settings.driftLimit;
  }

  private isStill(side: number, upright: boolean, time: number): boolean {
    if (!upright) {
      this.stillSince = NaN;
      return false;
    }
    // Measured over the whole wait: the speed between two poses is mostly noise.
    if (Number.isNaN(this.stillSince) || Math.abs(side - this.stillSide) > STILL_RADIUS) {
      this.stillSide = side;
      this.stillSince = time;
    }
    this.side = side;
    return time - this.stillSince >= this.settings.neutralHold;
  }

  private isJogging(body: Signals, offset: number, time: number): boolean {
    if (Math.abs(body.lean) > LEAN * SWING || Math.abs(body.rise) > HEIGHT * SWING) {
      this.averageSince = NaN;
      return false;
    }
    if (Number.isNaN(this.averageSince) || Math.abs(body.side - this.firstSide) > this.settings.laneEnter) {
      this.averageSince = time;
      this.firstSide = body.side;
      this.sums = { side: 0, lean: 0, rise: 0, poses: 0 };
    }
    const { sums } = this;
    sums.side += body.side;
    sums.lean += body.lean;
    sums.rise += body.rise;
    sums.poses++;
    if (time - this.averageSince < this.settings.neutralAverage) return false;
    this.averageSince = NaN;
    this.side = sums.side / sums.poses;
    return this.isUpright(this.side + offset, sums.lean / sums.poses, sums.rise / sums.poses);
  }
}
