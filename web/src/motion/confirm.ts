import { at, Joint, postureOf, seesHands, seesTorso, torsoOf, type Pose } from './body';
import type { MotionSettings } from './settings';

const HOLD = 1.2;
/** Above the shoulders, in upper bodies. */
const RAISED = 0.15;

/**
 * Both hands held up press the main button from across the room. They have to be down first, so hands that
 * are still in the air after a run press nothing.
 */
export class ConfirmGesture {
  /** From zero to one while the hands are up. */
  progress = 0;
  private wereDown = false;
  private since = NaN;

  constructor(private readonly settings: MotionSettings) {}

  reset(): void {
    this.progress = 0;
    this.wereDown = false;
    this.since = NaN;
  }

  /** True once for each time that the hands were held up long enough. */
  add(pose: Pose): boolean {
    const isUp = this.areRaised(pose);
    if (!isUp) this.wereDown ||= isUp === false;
    if (!isUp || !this.wereDown) {
      this.since = NaN;
      this.progress = 0;
      return false;
    }
    if (Number.isNaN(this.since)) this.since = pose.time;
    this.progress = Math.min(1, (pose.time - this.since) / HOLD);
    if (this.progress < 1) return false;
    this.reset();
    return true;
  }

  /** Null while the hands cannot be seen. */
  private areRaised(pose: Pose): boolean | null {
    if (!seesTorso(pose, this.settings) || !seesHands(pose, this.settings)) return null;
    const posture = postureOf(pose);
    const lowest = Math.min(at(pose, Joint.LeftWrist).y, at(pose, Joint.RightWrist).y);
    return lowest - posture.shoulderY >= RAISED * torsoOf(posture);
  }
}
