import { at, Joint, postureOf, seesTorso, torsoOf, type Pose } from './body';
import type { Side } from './detectors';
import type { MotionSettings } from './settings';

/** How far a hand goes to the side, in upper bodies. Waving and wiping the face stay below it. */
const TRAVEL = 0.85;
/** The longest time for that. */
const WINDOW = 0.7;
/** A hand counts between these heights above the hips, so up to the eyes. */
const HIGH = 0.35;
const HIGHEST = 1.6;
/** The way to the side has to be this many times the way up or down. A hand that is only lifted goes up. */
const FLAT = 1.8;
/** What is left of a swipe is no second one. */
const REST = 0.35;
/** A fast hand is blurred. For this long it may be out of sight. */
const BLUR = 0.15;
/** For this long the way back is no swipe to the other side. */
const WAY_BACK = 1.1;

interface Place {
  readonly time: number;
  readonly x: number;
  readonly y: number;
}

/** One hand that goes to the side moves the choice on a screen. The other one hangs down or rests on the hip. */
export class SwipeGesture {
  private way: Place[] = [];
  private hand: Joint | null = null;
  private lastSide: Side = 0;
  private lastTime = -Infinity;

  constructor(private readonly settings: MotionSettings) {}

  reset(): void {
    this.forget();
    this.lastSide = 0;
    this.lastTime = -Infinity;
  }

  /** The side of a swipe, once for each. */
  add(pose: Pose): Side {
    const place = this.follow(pose);
    if (!place) {
      if (pose.time - (this.way.at(-1)?.time ?? -Infinity) > BLUR) this.forget();
      return 0;
    }
    if (pose.time - this.lastTime < REST) return 0;
    this.way = this.way.filter(({ time }) => pose.time - time <= WINDOW);
    this.way.push(place);
    const side = this.judge(place);
    if (side === 0) return 0;
    this.way = [];
    if (side === -this.lastSide && pose.time - this.lastTime < WAY_BACK) return 0;
    this.lastSide = side;
    this.lastTime = pose.time;
    return side;
  }

  private forget(): void {
    this.way = [];
    this.hand = null;
  }

  private judge(now: Place): Side {
    for (const { x, y } of this.way) {
      const across = now.x - x;
      if (Math.abs(across) >= TRAVEL && Math.abs(across) >= FLAT * Math.abs(now.y - y)) return across > 0 ? 1 : -1;
    }
    return 0;
  }

  /** The only raised hand, seen from the shoulders, so that walking about moves nothing. */
  private follow(pose: Pose): Place | null {
    if (!seesTorso(pose, this.settings)) return null;
    const posture = postureOf(pose);
    const torso = torsoOf(posture);
    const raised = [Joint.LeftWrist, Joint.RightWrist].filter(joint => {
      const { y, confidence } = at(pose, joint);
      return confidence >= this.settings.handConfidence && (y - posture.hipY) / torso >= HIGH;
    });
    if (raised.length > 1) this.forget();
    const [hand] = raised;
    if (hand === undefined || raised.length > 1) return null;
    if (hand !== this.hand) this.forget();
    this.hand = hand;
    const { x, y } = at(pose, hand);
    const height = (y - posture.hipY) / torso;
    return height > HIGHEST ? null : { time: pose.time, x: (x - posture.shoulderX) / torso, y: height };
  }
}
