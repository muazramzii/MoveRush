import { aboveSway, type MotionSettings } from './settings';

const RHYTHM_MEMORY = 0.4;
/** Small steps are worth counting, so only errors of the pose model raise the threshold. */
const HIGHEST_LEAD = 2;

/** Running on the spot: the legs take turns. One knee alone or a hop is no step. */
export class MarchDetector {
  isActive = false;
  /** From zero to one. */
  pace = 0;
  private readonly lead: number;
  private leadingLeg = 0;
  private lastChange = -Infinity;
  private lastLifted = -Infinity;
  private lastStep = -Infinity;
  private interval = 0;
  private isBridged = false;

  constructor(
    private readonly settings: MotionSettings,
    sway: number
  ) {
    this.lead = aboveSway(settings.stepLead, sway, HIGHEST_LEAD);
  }

  get stepsPerMinute(): number {
    return this.isActive && this.interval > 0 ? 60 / this.interval : 0;
  }

  reset(): void {
    this.leadingLeg = 0;
    this.lastChange = this.lastLifted = this.lastStep = -Infinity;
    this.isActive = false;
    this.pace = 0;
  }

  update(legLead: number, lean: number, time: number, seconds: number): void {
    const needed = this.lead + this.settings.leanLead * Math.abs(lean);
    const leg = legLead >= needed ? 1 : legLead <= -needed ? -1 : 0;
    if (leg !== 0) this.lastLifted = time;
    // After a real pause or a landing either leg may start again.
    else if (this.isBridged || time - this.lastLifted >= this.settings.standingStill) this.leadingLeg = 0;
    if (leg !== 0 && leg !== this.leadingLeg) {
      this.leadingLeg = leg;
      const sinceChange = time - this.lastChange;
      this.lastChange = time;
      if (sinceChange >= this.settings.shortestStep) this.step(time);
    }
    this.advance(time, seconds);
  }

  /** Keeps a runner going through a jump or a duck, once until the next step. */
  bridge(time: number): void {
    if (this.isBridged || time - this.lastStep > this.settings.longestStep) return;
    this.isBridged = true;
    this.isActive = true;
    this.lastStep = time;
  }

  /** Whoever stays low under a gate must not stop there. */
  hold(time: number): void {
    if (this.isBridged && this.isActive) this.lastStep = time;
  }

  advance(time: number, seconds: number): void {
    this.isActive &&= time - this.lastStep <= this.patience();
    const target = this.isActive ? this.targetPace() : 0;
    this.pace =
      target > this.pace
        ? Math.min(target, this.pace + this.settings.paceGain * seconds)
        : Math.max(target, this.pace - this.settings.paceLoss * seconds);
  }

  private step(time: number): void {
    if (!this.isActive) {
      this.interval = 0;
    } else if (!this.isBridged) {
      const latest = time - this.lastStep;
      this.interval = this.interval > 0 ? this.interval + RHYTHM_MEMORY * (latest - this.interval) : latest;
    }
    this.isActive = true;
    this.isBridged = false;
    this.lastStep = time;
  }

  /** Someone who marches quickly and stops is noticed sooner than someone who marches slowly. */
  private patience(): number {
    const { longestStep, longestPause } = this.settings;
    if (this.isBridged) return longestPause;
    return this.interval > 0 ? Math.min(longestStep, Math.max(this.interval * 1.8, longestStep / 2)) : longestStep;
  }

  private targetPace(): number {
    const { fullCadence, easyCadence, firstStepPace } = this.settings;
    const share = Math.min(1, Math.max(0, (this.stepsPerMinute - easyCadence) / (fullCadence - easyCadence)));
    return firstStepPace + share * (1 - firstStepPace);
  }
}
