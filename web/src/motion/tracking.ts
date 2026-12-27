import { seesLegs, seesTorso, type Pose } from './body';
import type { MotionSettings } from './settings';

/** The most that a computer that stood still for a moment puts off the decision, in seconds. */
const LONGEST_EXCUSE = 0.6;

/** Decides whether the player is there. One bad picture changes nothing. */
export class TrackingMonitor {
  isLost = true;
  seesTorso = false;
  seesLegs = false;
  private lastSeen = -Infinity;
  private seenSince = NaN;
  private excused = 0;

  constructor(private readonly settings: MotionSettings) {}

  /** For somebody who has just been measured. */
  find(time: number): void {
    this.isLost = false;
    this.lastSeen = this.seenSince = time;
  }

  update(pose: Pose): void {
    this.seesTorso = seesTorso(pose, this.settings);
    this.seesLegs = this.seesTorso && seesLegs(pose, this.settings);
    if (!this.seesTorso) {
      this.seenSince = NaN;
      this.advance(pose.time);
      return;
    }
    if (Number.isNaN(this.seenSince)) this.seenSince = pose.time;
    this.lastSeen = pose.time;
    this.excused = 0;
    if (this.isLost && pose.time - this.seenSince >= this.settings.foundAfter) this.isLost = false;
  }

  /** The game itself stood still, so nobody could have been seen. That is not the player's fault. */
  excuse(seconds: number): void {
    this.excused = Math.min(this.excused + seconds, LONGEST_EXCUSE);
  }

  advance(now: number): void {
    if (now - this.lastSeen < this.settings.lostAfter + this.excused) return;
    this.isLost = true;
    this.seesTorso = this.seesLegs = false;
    this.seenSince = NaN;
  }
}
