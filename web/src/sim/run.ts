import type { Coin, Course, Row } from './course';
import { Command, Hazard, RULES, speedAt } from './rules';

/** One run on a course, tick by tick. The first hit ends it, and nothing changes after that. */
export class Run {
  tick = 0;
  mm = 0;
  coins = 0;
  cleared = 0;
  targetLane: number = RULES.startLane;
  isMoving = false;
  isCrashed = false;
  /** For drawing only. */
  readonly taken = new Set<Coin>();

  private nextCoin = 0;
  private previousLane: number = RULES.startLane;
  private laneTicks = 0;
  private waitingLane = 0;
  private jumpTicks = 0;
  private isDucking = false;

  constructor(readonly course: Course) {}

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
    return this.isCrashed || this.tick >= RULES.durationTicks;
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
    this.jumpTicks = Math.max(this.jumpTicks - 1, 0);
    this.laneTicks = Math.max(this.laneTicks - 1, 0);
    if (this.laneTicks === 0 && this.waitingLane !== 0) {
      const direction = this.waitingLane;
      this.waitingLane = 0;
      this.changeLane(direction);
    }
  }

  private move(): void {
    const from = this.mm;
    this.mm += speedAt(from);
    const row = this.course.rows[this.cleared];
    if (row && this.isHitBy(row, from)) {
      // A hit comes first, so the tick that ends the run collects nothing.
      this.isCrashed = true;
      return;
    }
    this.collect();
    if (row && this.mm > row.mm + RULES.blockHalfDepthMm) this.cleared++;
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
