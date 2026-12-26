import { seesLegs, seesTorso, type Pose } from './body';
import type { MotionSettings } from './settings';

/** Decides whether the player is there. One bad picture changes nothing. */
export class TrackingMonitor {
  isLost = true;
  seesTorso = false;
  seesLegs = false;
  private lastSeen = -Infinity;
  private seenSince = NaN;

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
    if (this.isLost && pose.time - this.seenSince >= this.settings.foundAfter) this.isLost = false;
  }

  advance(now: number): void {
    if (now - this.lastSeen < this.settings.lostAfter) return;
    this.isLost = true;
    this.seesTorso = this.seesLegs = false;
    this.seenSince = NaN;
  }
}
