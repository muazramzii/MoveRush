import { compare, postureOf, type Baseline, type Pose, type Signals } from './body';
import { CrouchDetector } from './crouch';
import { HandsDetector, JumpDetector, SideDetector, ZoneDetector, type Side } from './detectors';
import { OneEuroFilter } from './filter';
import { MarchDetector } from './march';
import { NeutralStance } from './neutral';
import type { JumpStyle, LaneStyle, MotionSettings } from './settings';
import { TrackingMonitor } from './tracking';

export type Gesture = 'left' | 'right' | 'jump' | 'crouch';

const NEUTRAL_HEIGHT = 0.12;

/** Turns poses of one calibrated player into movements. Each reads only the joints that it needs. */
export class MotionInterpreter {
  jump: JumpStyle = 'hop';
  /** Where the runner is, from minus one to one. Needed for lanes on the floor. */
  runnerLane: Side = 0;
  isReady = false;
  needsCalibration = false;
  readonly march: MarchDetector;
  private readonly tracking: TrackingMonitor;
  private readonly neutral: NeutralStance;
  private readonly sides: SideDetector;
  private readonly zones: ZoneDetector;
  private readonly jumps: JumpDetector;
  private readonly hands: HandsDetector;
  private readonly crouches: CrouchDetector;
  private readonly filters: Record<keyof Signals, OneEuroFilter>;
  private laneStyle: LaneStyle = 'lean';
  private lastPose = -Infinity;
  private lastBody = -Infinity;
  private lastLegs = -Infinity;
  private heightShift = 0;

  constructor(
    private readonly settings: MotionSettings,
    private readonly baseline: Baseline
  ) {
    this.tracking = new TrackingMonitor(settings);
    this.neutral = new NeutralStance(settings);
    this.sides = new SideDetector(settings, baseline.sideSway);
    this.zones = new ZoneDetector(settings, baseline.sideSway);
    this.jumps = new JumpDetector(settings, baseline.heightSway);
    this.hands = new HandsDetector(settings);
    this.crouches = new CrouchDetector(settings, baseline.heightSway);
    this.march = new MarchDetector(settings, baseline.legSway);
    const filter = () => new OneEuroFilter(settings.restCutoff, settings.speedCutoff);
    this.filters = {
      side: filter(),
      lean: filter(),
      rise: filter(),
      shoulderRise: filter(),
      feetRise: filter(),
      legLead: filter(),
      leftStep: filter(),
      rightStep: filter()
    };
  }

  get lanes(): LaneStyle {
    return this.laneStyle;
  }

  set lanes(style: LaneStyle) {
    if (style === this.laneStyle) return;
    this.laneStyle = style;
    this.needsCalibration ||= this.isPlaced && !ZoneDetector.fits(this.baseline.sideRoom, this.settings);
    this.rearm();
  }

  get side(): Side {
    return this.isPlaced ? this.zones.zone : this.sides.side;
  }

  /** Where the lanes to the left and to the right begin, in the lengths of a pose. */
  get borders(): readonly [number, number] {
    const { torso, posture } = this.baseline;
    const [middle, way] = this.isPlaced
      ? [posture.hipX, this.settings.zoneEnter]
      : [posture.shoulderX + this.sides.middle * torso, this.sides.border];
    return [middle - way * torso, middle + way * torso];
  }

  get isLost(): boolean {
    return this.tracking.isLost;
  }

  get isCrouching(): boolean {
    return this.crouches.isHeld;
  }

  private get isPlaced(): boolean {
    return this.laneStyle === 'position';
  }

  /** Forgets every movement that has begun. The next one counts after a neutral stance. */
  rearm(): void {
    this.isReady = false;
    this.neutral.reset();
    this.sides.reset();
    this.jumps.reset();
    this.hands.reset();
    this.crouches.reset();
    this.march.reset();
    Object.values(this.filters).forEach(filter => filter.reset());
  }

  /** The measuring was a neutral stance already, so the first movement after it counts at once. */
  startNeutral(time: number): void {
    this.tracking.find(time);
    this.isReady = true;
  }

  process(pose: Pose, now: number): Gesture | null {
    if (pose.time <= this.lastPose || now - pose.time > this.settings.oldestPose) {
      this.advance(now);
      return null;
    }
    const seconds = elapsed(this.lastPose, pose.time);
    this.lastPose = pose.time;
    this.tracking.update(pose);
    if (this.tracking.isLost) {
      this.lose();
      return null;
    }
    if (!this.tracking.seesTorso) {
      this.crouches.interrupt();
      this.march.advance(pose.time, seconds);
      return null;
    }
    return this.interpret(pose, seconds);
  }

  excuse(seconds: number): void {
    this.tracking.excuse(seconds);
  }

  advance(now: number): void {
    this.tracking.advance(now);
    if (this.tracking.isLost) this.lose();
  }

  private interpret(pose: Pose, seconds: number): Gesture | null {
    const { time } = pose;
    const legs = this.tracking.seesLegs;
    const bodySeconds = elapsed(this.lastBody, time);
    const body = this.smooth(pose, legs, bodySeconds);
    if (!this.isReady) {
      this.waitForNeutral(body, time);
      return null;
    }
    this.crouches.release(body);
    if (this.crouches.isHeld) this.march.hold(time);
    const jumped = this.hasJumped(pose, body, legs);
    // Somebody who jumps off with one foot higher than the other makes no step.
    if (legs && this.jumps.isGrounded && this.filters.rise.speed < this.settings.jumpSpeed) {
      this.march.update(body.legLead, body.lean, time, seconds);
    } else {
      this.march.advance(time, seconds);
    }
    if (jumped) {
      this.crouches.interrupt();
      this.march.bridge(time);
      return 'jump';
    }
    if (this.hasDucked(body, time)) {
      this.march.bridge(time);
      return 'crouch';
    }
    const side = this.isPlaced
      ? this.zones.update(placeOf(body), this.runnerLane, time)
      : this.sides.update(body.side, legs ? [body.leftStep, body.rightStep] : null, time);
    this.followDrift(body, bodySeconds);
    return side === 0 ? null : side > 0 ? 'right' : 'left';
  }

  private smooth(pose: Pose, legs: boolean, bodySeconds: number): Signals {
    const { filters } = this;
    const raw = compare(postureOf(pose), this.baseline, this.heightShift);
    const legSeconds = elapsed(this.lastLegs, pose.time);
    this.lastBody = pose.time;
    if (legs) this.lastLegs = pose.time;
    return {
      side: filters.side.add(raw.side, bodySeconds),
      lean: filters.lean.add(raw.lean, bodySeconds),
      rise: filters.rise.add(raw.rise, bodySeconds),
      shoulderRise: filters.shoulderRise.add(raw.shoulderRise, bodySeconds),
      feetRise: legs ? filters.feetRise.add(raw.feetRise, legSeconds) : 0,
      legLead: legs ? filters.legLead.add(raw.legLead, legSeconds) : 0,
      leftStep: legs ? filters.leftStep.add(raw.leftStep, legSeconds) : 0,
      rightStep: legs ? filters.rightStep.add(raw.rightStep, legSeconds) : 0
    };
  }

  /** Both ways are always followed: a hop that does not count still ends with a landing. */
    const { rise, side, lean } = this.filters;
  private hasJumped(pose: Pose, body: Signals, legs: boolean): boolean {
    const raised = this.hands.update(pose, this.baseline.torso);
    const hopped =
      legs && !this.crouches.isHeld && this.jumps.update(body, rise.speed, side.speed - lean.speed, pose.time);
    return this.jump === 'hop' ? hopped : raised && !this.crouches.isHeld;
  }

  /** Knees that catch a landing are no duck yet, but nobody has to wait for the end of it to duck. */
  private hasDucked(body: Signals, time: number): boolean {
    const { crouches, jumps, filters } = this;
    if (!jumps.isGrounded && !jumps.isLanding) {
      crouches.interrupt();
      return false;
    }
    const climb = { hips: filters.rise.speed, shoulders: filters.shoulderRise.speed };
    const isEarly = jumps.isGrounded && crouches.foresee(body, climb, time);
    return isEarly || crouches.update(body, time);
  }

  /** Nobody finds the exact spot of the calibration again. For leans the place of the neutral stance is the new middle. */
  private waitForNeutral(body: Signals, time: number): void {
    if (this.isPlaced) {
      this.zones.locate(placeOf(body));
      const beside = body.side - this.zones.zone * this.settings.zoneWidth;
      this.isReady = this.neutral.add(body, Math.abs(beside) <= this.settings.driftLimit, time);
    } else if (this.neutral.add(body, Math.abs(body.side) <= this.settings.stepLimit, time)) {
      this.sides.middle = this.neutral.side;
      this.isReady = true;
    }
    this.needsCalibration ||= this.neutral.isOverdue;
  }

  /** People wander while they march. The middle follows slowly, but only while the body is upright in it. */
  private followDrift(body: Signals, seconds: number): void {
    const upright = this.jumps.isGrounded && !this.crouches.isHeld && Math.abs(body.rise) < NEUTRAL_HEIGHT;
    const { sides } = this;
    const bent = this.isPlaced ? body.lean : body.side - sides.middle;
    if (!upright || sides.side !== 0 || Math.abs(bent) > this.settings.laneExit) return;
    const { torso } = this.baseline;
    const share = Math.min(1, seconds / this.settings.driftTime);
    if (!this.isPlaced) sides.middle += bent * share;
    this.heightShift += body.rise * torso * share;
    const { driftLimit, stepLimit } = this.settings;
    this.needsCalibration ||= Math.abs(sides.middle) > stepLimit || Math.abs(this.heightShift) > driftLimit * torso;
  }

  private lose(): void {
    if (this.isReady || this.neutral.isWaiting) this.rearm();
  }
}

/** Leaning moves the shoulders, so the hips show the place. */
const placeOf = (body: Signals) => body.side - body.lean;

const elapsed = (from: number, to: number) => (from === -Infinity ? 0 : to - from);
