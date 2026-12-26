import type { Coin, Course, Row } from './course';
import { Command, Hazard, RULES } from './rules';

/** An endless run becomes this slow while the camera cannot keep up. */
const HELD_BACK = 105;
/** Ticks for each step back to the full speed. Slowing down takes one tick for each. */
const RECOVERY = 5;
/** Ticks for which a runner in training is slow after a hit. */
const TRIP_TICKS = 40;

/** One run on a course, tick by tick. The first hit ends it, except in training, and nothing changes after that. */
export class Run {
  tick = 0;
  mm = 0;
  coins = 0;
  cleared = 0;
  targetLane: number = RULES.startLane;
  isMoving = false;
  isCrashed = false;
  /** Whether the camera is too slow for the player to be read well. */
  isHeldBack = false;
  /** Rows that the runner of a training ran into, with the lane. */
  readonly missed = new Map<Row, number>();
  /** For drawing only. */
  readonly taken = new Set<Coin>();

  private nextCoin = 0;
  private previousLane: number = RULES.startLane;
  private laneTicks = 0;
  private waitingLane = 0;
  private jumpTicks = 0;
  private isDucking = false;
  private tripTicks = 0;
  private limit: number;

  constructor(readonly course: Course) {
    this.limit = course.rules.speedAt(0);
  }

  /** Coins of the course that are behind the runner, taken or not. */
  get coinsPassed(): number {
    return this.nextCoin;
  }

  /** Millimetres for each tick, without what a hit costs. */
  get pace(): number {
    const { rules } = this.course;
    return rules.adapts ? this.limit : rules.speedAt(this.mm);
  }

  /** Millimetres that the next tick goes. */
  get speed(): number {
    return this.tripTicks > 0 ? Math.trunc(this.pace / 2) : this.pace;
  }

  /** The lane that counts: the new one from the middle of a change. */
  get lane(): number {
    return this.laneTicks > RULES.laneChangeTicks / 2 ? this.previousLane : this.targetLane;
  }

  /** The way between two lanes, from the left edge, for drawing. */
  get lanePlace(): number {
    const share = 1 - this.laneTicks / RULES.laneChangeTicks;
    return this.previousLane + (this.targetLane - this.previousLane) * (this.laneTicks > 0 ? share : 1);
  }

  get isAirborne(): boolean {
    return this.jumpTicks > 0;
  }

  /** From zero at the start of a jump to one at the landing. */
  get jumpProgress(): number {
    return this.jumpTicks > 0 ? 1 - this.jumpTicks / RULES.jumpTicks : 0;
  }

  /** Low enough for a high gate. Ducking in the air counts from the landing. */
  get isLow(): boolean {
    return this.isDucking && !this.isAirborne;
  }

  get isFinished(): boolean {
    return this.isCrashed || this.tick >= this.course.rules.ticks || this.mm >= this.course.endMm;
  }

  get score(): number {
    return this.coins * 10 + Math.trunc(this.mm / 1000) * 2 + this.cleared * 50;
  }

  /** The hazard that ended the run. */
  get obstacle(): Hazard {
    return this.isCrashed ? (this.course.rows[this.cleared]?.hazards[this.lane] ?? Hazard.None) : Hazard.None;
  }

  apply(command: Command): void {
    if (this.isFinished) return;
    switch (command) {
      case Command.PaceStart:
        this.isMoving = true;
        break;
      case Command.PaceStop:
        this.isMoving = false;
        break;
      case Command.Left:
        this.changeLane(-1);
        break;
      case Command.Right:
        this.changeLane(1);
        break;
      case Command.Jump:
        if (!this.isAirborne) this.jumpTicks = RULES.jumpTicks;
        break;
      case Command.Duck:
        this.isDucking = true;
        break;
      case Command.DuckEnd:
        this.isDucking = false;
        break;
    }
  }

  step(): void {
    if (this.isFinished) return;
    this.tick++;
    if (this.isMoving) this.move();
    if (this.isCrashed) return;
    this.adapt();
    this.tripTicks = Math.max(this.tripTicks - 1, 0);
    this.jumpTicks = Math.max(this.jumpTicks - 1, 0);
    this.laneTicks = Math.max(this.laneTicks - 1, 0);
    if (this.laneTicks === 0 && this.waitingLane !== 0) {
      const direction = this.waitingLane;
      this.waitingLane = 0;
      this.changeLane(direction);
    }
  }

  private move(): void {
    const { course, mm: from } = this;
    this.mm += this.speed;
    course.extendFrom(this.mm);
    const row = course.rows[this.cleared];
    if (row && !this.missed.has(row) && this.isHitBy(row, from)) {
      if (!course.rules.forgives) {
        // A hit comes first, so the tick that ends the run collects nothing.
        this.isCrashed = true;
        return;
      }
      this.missed.set(row, this.lane);
      this.tripTicks = TRIP_TICKS;
      course.repeat(row);
    }
    this.collect();
    if (row && this.mm > row.mm + RULES.blockHalfDepthMm) this.cleared++;
  }

  /** The speed follows the course in small steps, so that nobody feels a jolt. */
  private adapt(): void {
    const { rules } = this.course;
    if (!rules.adapts) return;
    const wanted = Math.min(rules.speedAt(this.mm), this.isHeldBack ? HELD_BACK : Infinity);
    if (wanted < this.limit) this.limit--;
    else if (wanted > this.limit && this.tick % RECOVERY === 0) this.limit++;
  }

  private changeLane(direction: number): void {
    if (this.laneTicks > 0) {
      // One change can wait for the one before it. The latest wins.
      this.waitingLane = direction;
      return;
    }
    const next = this.targetLane + direction;
    if (next < 0 || next >= RULES.laneCount) return;
    this.previousLane = this.targetLane;
    this.targetLane = next;
    this.laneTicks = RULES.laneChangeTicks;
  }

  private collect(): void {
    for (;;) {
      const coin = this.course.coins[this.nextCoin];
      if (!coin || coin.mm > this.mm) return;
      this.nextCoin++;
      if (coin.lane !== this.lane || coin.airborne !== this.isAirborne) continue;
      this.coins++;
      this.taken.add(coin);
    }
  }

  /** Looks at the whole way of this tick, so no speed is high enough to pass through anything. */
  private isHitBy(row: Row, from: number): boolean {
    const hazard = row.hazards[this.lane];
    const half = hazard === Hazard.Block ? RULES.blockHalfDepthMm : RULES.gateHalfDepthMm;
    if (this.mm < row.mm - half || from >= row.mm + half) return false;
    return (
      hazard === Hazard.Block ||
      (hazard === Hazard.Low && !this.isAirborne) ||
      (hazard === Hazard.High && !this.isLow)
    );
  }
}
