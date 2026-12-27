import { at, Joint, POSTURE_KEYS, postureOf, seesLegs, seesTorso, torsoOf } from './body';
import type { Baseline, Pose, Posture } from './body';
import { ZoneDetector } from './detectors';
import type { LaneStyle, MotionSettings } from './settings';

/** What keeps the measuring from going on, as advice for the player. */
export type PlaceIssue =
  | 'no-body'
  | 'no-legs'
  | 'too-close'
  | 'too-far'
  | 'off-centre'
  | 'turned-away'
  | 'sides-swapped'
  | 'moving';

const LONGEST_GAP = 0.3;
/** Shoulders to feet as a share of the picture. More leaves no room to jump. */
const TALLEST = 0.78;
const SHORTEST = 0.35;
const WIDEST_OFFSET = 0.3;
const NARROWEST_SHOULDERS = 0.35;
const STILL_RADIUS = 0.15;
const GROUP = 8;
/** Scales the median deviation to a standard deviation for normally spread values. */
const DEVIATION_SCALE = 1.4826;

/** Measures the player while they stand still. Only medians are kept, and only for the session. */
export class Calibrator {
  issue: PlaceIssue | null = 'no-body';
  progress = 0;
  baseline: Baseline | null = null;
  lanes: LaneStyle = 'position';
  private samples: Posture[] = [];
  private startedAt = 0;
  private lastAt = -Infinity;

  constructor(private readonly settings: MotionSettings) {}

  restart(): void {
    this.discard();
    this.baseline = null;
    this.issue = 'no-body';
    this.lastAt = -Infinity;
  }

  add(pose: Pose): void {
    if (this.baseline || pose.time <= this.lastAt) return;
    this.issue = this.check(pose);
    // One bad pose is forgiven. The gap ends the attempt when they continue.
    if (pose.time - this.lastAt > LONGEST_GAP) this.discard();
    if (this.issue) return;
    if (this.samples.length === 0) this.startedAt = pose.time;
    this.lastAt = pose.time;
    this.samples.push(postureOf(pose));
    if (this.hasMoved()) {
      this.issue = 'moving';
      this.discard();
      return;
    }
    const { calibrationTime, calibrationPoses } = this.settings;
    this.progress = Math.min(
      1,
      (pose.time - this.startedAt) / calibrationTime,
      this.samples.length / calibrationPoses
    );
    if (this.progress >= 1) this.finish(pose.halfWidth);
  }

  private discard(): void {
    this.samples = [];
    this.progress = 0;
  }

  private check(pose: Pose): PlaceIssue | null {
    const { settings } = this;
    if (!seesTorso(pose, settings)) return 'no-body';
    if (!seesLegs(pose, settings, settings.calibrationFeet)) return 'no-legs';
    const posture = postureOf(pose);
    const torso = torsoOf(posture);
    const height = posture.shoulderY - Math.min(posture.leftFoot, posture.rightFoot);
    if (height > TALLEST) return 'too-close';
    if (height < SHORTEST) return 'too-far';
    if (Math.abs(posture.hipX) > WIDEST_OFFSET) return 'off-centre';
    if (this.lanes === 'position' && !ZoneDetector.fits(roomBeside(posture, pose.halfWidth), settings)) {
      return ZoneDetector.fits(pose.halfWidth / torso, settings) ? 'off-centre' : 'too-close';
    }
    const width = at(pose, Joint.RightShoulder).x - at(pose, Joint.LeftShoulder).x;
    if (width < -NARROWEST_SHOULDERS * torso) return 'sides-swapped';
    return width < NARROWEST_SHOULDERS * torso ? 'turned-away' : null;
  }

  /** Compares the first few poses with the latest few, because single poses differ by errors of the model. */
  private hasMoved(): boolean {
    const { samples } = this;
    const first = samples[0];
    if (!first || samples.length < GROUP * 2) return false;
    const radius = STILL_RADIUS * torsoOf(first);
    const sum = (part: Posture[], key: keyof Posture) => part.reduce((total, sample) => total + sample[key], 0);
    return (['hipX', 'hipY', 'shoulderX', 'leftFoot', 'rightFoot'] as const).some(
      key => Math.abs(sum(samples.slice(-GROUP), key) - sum(samples.slice(0, GROUP), key)) / GROUP > radius
    );
  }

  private finish(halfWidth: number): void {
    const { samples } = this;
    const posture = Object.fromEntries(
      POSTURE_KEYS.map(key => [key, median(samples.map(sample => sample[key]))])
    ) as unknown as Posture;
    const torso = torsoOf(posture);
    const legLead = median(samples.map(sample => sample.leftLeg - sample.rightLeg));
    const sway = (error: (sample: Posture) => number) =>
      (median(samples.map(sample => Math.abs(error(sample)))) * DEVIATION_SCALE) / torso;
    this.baseline = {
      posture,
      torso,
      sideSway: sway(sample => sample.shoulderX - posture.shoulderX),
      heightSway: sway(sample => sample.hipY - posture.hipY),
      legSway: sway(sample => sample.leftLeg - sample.rightLeg - legLead),
      sideRoom: median(samples.map(sample => roomBeside(sample, halfWidth)))
    };
    // The single measurements are not needed any more and are not kept.
    this.samples = [];
  }
}

const roomBeside = (posture: Posture, halfWidth: number) => (halfWidth - Math.abs(posture.hipX)) / torsoOf(posture);

/** Medians ignore the few poses in which the model was wrong. Averages would not. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}
