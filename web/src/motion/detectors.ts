import { at, Joint, seesHands, type Pose, type Signals } from './body';
import { aboveSway, type MotionSettings } from './settings';

export type Side = -1 | 0 | 1;
const sideOf = (value: number) => Math.sign(value) as Side;

const STILL_FEET = 0.1;
/** As a share of the player's last step. More takes them across two lanes. */
const ACROSS = 1.6;

/**
 * One lane change for each lean or step. Somebody who leans has to come back before the next one. Somebody who
 * steps aside with both feet has a new place there, and the step back is a lane change of its own.
 */
export class SideDetector {
  side: Side = 0;
  /** The place between two movements, in upper bodies beside the first one. */
  middle = 0;
  private readonly enter: number;
  private last = -Infinity;
  /** How far both feet have gone in this movement. */
  private reach = 0;
  /** How far this player steps for one lane. */
  private stride = Infinity;
  private lanes = 0;
  private feet = 0;
  private feetSince = 0;

  constructor(
    private readonly settings: MotionSettings,
    sway: number
  ) {
    this.enter = aboveSway(settings.laneEnter, sway);
  }

  /** From the middle to the place where the next lane begins. */
  get border(): number {
    return this.enter;
  }

  /** Ends the movement. The middle stays. */
  reset(): void {
    this.side = 0;
    this.last = -Infinity;
  }

  /** The place of the shoulders, and how far each foot has moved, or nothing while the feet cannot be seen. */
  update(shoulders: number, feet: readonly [number, number] | null, time: number): Side {
    const from = shoulders - this.middle;
    if (this.side === 0) {
      if (Math.abs(from) < this.enter || time - this.last < this.settings.laneRest) return 0;
      return this.begin(sideOf(from), time);
    }
    const { side } = this;
    if (feet) this.follow(Math.min(...feet.map(foot => (foot - this.middle) * side)), time);
    const hasStepped = this.reach >= this.settings.stepEnter;
    // Back again before the feet came to rest.
    if (hasStepped && from * side <= this.reach - this.enter) {
      this.middle += this.reach * side;
      return this.begin(-side as Side, time);
    }
    if (hasStepped && time - this.feetSince >= this.settings.stepSettled) {
      this.middle += this.feet * side;
      this.stride = this.feet / this.lanes;
      this.reach = 0;
      if (Math.abs(shoulders - this.middle) <= this.settings.laneExit) this.side = 0;
      return 0;
    }
    // From one side of the floor to the other in one go.
    const across = Math.max(this.settings.zoneWidth, this.stride * ACROSS);
    if (this.lanes === 1 && this.reach >= across) {
      this.lanes = 2;
      return side;
    }
    if (Math.abs(from) <= this.settings.laneExit) this.side = 0;
    return 0;
  }

  private begin(side: Side, time: number): Side {
    this.side = side;
    this.last = time;
    this.lanes = 1;
    this.reach = this.feet = 0;
    this.feetSince = time;
    return side;
  }

  private follow(feet: number, time: number): void {
    if (Math.abs(feet - this.feet) > STILL_FEET) {
      this.feet = feet;
      this.feetSince = time;
    }
    this.reach = Math.max(this.reach, feet);
  }
}

/** From the middle of the body to the end of a swinging arm. */
const BODY = 0.8;

/** Three places with fixed lines between them. Asks until the runner is in the lane in which the player is. */
export class ZoneDetector {
  zone: Side = 0;
  private readonly enter: number;
  private last = -Infinity;

  constructor(
    private readonly settings: MotionSettings,
    sway: number
  ) {
    this.enter = aboveSway(settings.zoneEnter, sway);
  }

  static fits(room: number, settings: MotionSettings): boolean {
    return room >= settings.zoneWidth + BODY;
  }

  /** The lines to the left and to the right. Whoever has crossed one has to come back a little further. */
  get borders(): readonly [number, number] {
    const { zoneExit } = this.settings;
    return [this.zone < 0 ? -zoneExit : -this.enter, this.zone > 0 ? zoneExit : this.enter];
  }

  locate(place: number): void {
    const [left, right] = this.borders;
    this.zone = place < left ? -1 : place > right ? 1 : 0;
  }

  /** The place of the chest, which moves first in a step as well as in a lean, and its speed. */
  update(place: number, speed: number, runner: number, time: number): Side {
    const { zoneAhead, zoneFurthest, zoneRest } = this.settings;
    const ahead = Math.min(Math.abs(speed) * zoneAhead, zoneFurthest) * Math.sign(speed);
    this.locate(place + ahead);
    if (this.zone === runner || time - this.last < zoneRest) return 0;
    this.last = time;
    return this.zone > runner ? 1 : -1;
  }
}

const STEADY_RISE = 0.1;
const STEADY_TIME = 0.08;
const LONGEST_FLIGHT = 1.2;
/** A hop to the side may still go up for this long after the feet have arrived. */
const AFTER_STEP = 0.2;

/** A jump is a quick rise of the hips with both feet off the ground. One jump, one report. */
export class JumpDetector {
  private readonly rise: number;
  private phase: 'grounded' | 'leaving' | 'airborne' | 'landing' = 'grounded';
  private since = 0;
  private lastStep = -Infinity;

  constructor(
    private readonly settings: MotionSettings,
    sway: number
  ) {
    this.rise = aboveSway(settings.jumpRise, sway);
  }

  get isGrounded(): boolean {
    return this.phase === 'grounded';
  }

  reset(): void {
    this.phase = 'grounded';
  }

  /** The hips are down again, although the knees may still bend. */
  get isLanding(): boolean {
    return this.phase === 'landing';
  }

  /** The speed upwards, and how fast the whole body moves to the side. */
  update(body: Signals, speed: number, sideSpeed: number, time: number): boolean {
    const { hopRise, hopSpeed, jumpFeet } = this.settings;
    if (Math.abs(sideSpeed) > hopSpeed) this.lastStep = time;
    const rise = time - this.lastStep <= AFTER_STEP ? Math.max(this.rise, hopRise) : this.rise;
    const hasLeft = body.rise >= rise && body.feetRise >= jumpFeet;
    switch (this.phase) {
      case 'grounded':
        if (hasLeft && speed >= this.settings.jumpSpeed) this.enter('leaving', time);
        return false;
      case 'leaving':
        this.enter(hasLeft && speed > 0 ? 'airborne' : 'grounded', time);
        return !this.isGrounded;
      case 'airborne':
        // After a step back the feet look higher for good. Then the hips show the landing.
        if (
          body.feetRise < this.settings.jumpFeet / 2 ||
          body.rise < this.rise / 2 ||
          time - this.since > LONGEST_FLIGHT
        ) {
          this.enter('landing', time);
        }
        return false;
      case 'landing': {
        const steady = Math.abs(body.rise) < STEADY_RISE;
        if (time - this.since >= (steady ? STEADY_TIME : this.settings.landing)) this.enter('grounded', time);
        return false;
      }
    }
  }

  private enter(phase: JumpDetector['phase'], time: number): void {
    this.phase = phase;
    this.since = time;
  }
}

/** Both hands beside the head, instead of a jump. They have to come down before the next one. */
export class HandsDetector {
  private isUp = true;
  private isChanging = false;
  private lastSeen = -Infinity;

  constructor(private readonly settings: MotionSettings) {}

  reset(): void {
    this.isUp = true;
    this.isChanging = false;
  }

  update(pose: Pose, torso: number): boolean {
    if (!seesHands(pose, this.settings)) return false;
    if (pose.time - this.lastSeen > this.settings.oldestPose) this.reset();
    this.lastSeen = pose.time;
    const lower = Math.min(at(pose, Joint.LeftWrist).y, at(pose, Joint.RightWrist).y);
    const shoulders = (at(pose, Joint.LeftShoulder).y + at(pose, Joint.RightShoulder).y) / 2;
    const height = (lower - shoulders) / torso;
    // A single wrong pose must neither raise the hands nor lower them.
    const wasChanging = this.isChanging;
    this.isChanging = this.isUp ? height <= this.settings.handsDown : height >= this.settings.handsUp;
    if (!this.isChanging || !wasChanging) return false;
    this.isChanging = false;
    this.isUp = !this.isUp;
    return this.isUp;
  }
}
