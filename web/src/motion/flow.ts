import type { Pose } from './body';
import { Calibrator, type PlaceIssue } from './calibrator';
import type { Side } from './detectors';
import { PlayerGuard } from './guard';
import { MotionInterpreter, type Gesture } from './interpreter';
import type { JumpStyle, LaneStyle, MotionSettings } from './settings';

export type Stage =
  | 'no-camera'
  | 'searching'
  | 'positioning'
  | 'calibrating'
  | 'practice'
  | 'ready'
  | 'countdown'
  | 'running'
  | 'lost'
  | 'returning'
  | 'paused';

export const PRACTICE_MOVES = ['left', 'right', 'jump', 'crouch', 'march'] as const;
export type PracticeMove = (typeof PRACTICE_MOVES)[number];

/**
 * The way from the camera to a run: find the player, measure them, practise, count down, run. Whoever
 * leaves the picture gets a countdown when they are back.
 */
export class MotionFlow {
  stage: Stage = 'no-camera';
  /** Seconds until the run begins or goes on. */
  countdown = 0;
  issue: PlaceIssue | null = 'no-body';
  jump: JumpStyle = 'hop';
  lanes: LaneStyle = 'position';
  runnerLane: Side = 0;
  /** Whether the movements are tried before a run. Somebody who has done it goes straight on. */
  wantsPractice = true;
  readonly practised = new Set<PracticeMove>();
  /** The movement that was seen last in the practice, and how many there were. */
  seen: PracticeMove | null = null;
  seenCount = 0;
  private readonly calibrator: Calibrator;
  private readonly guard: PlayerGuard;
  private interpreter: MotionInterpreter | null = null;
  /** Nobody runs in the practice, so a change of lanes that was seen counts as done. */
  private practiceLane: Side = 0;
  private isInRun = false;
  private isPaused = false;
  private countdownEnd = 0;
  private lastPose = -Infinity;
  private goodSince = NaN;

  constructor(readonly settings: MotionSettings) {
    this.calibrator = new Calibrator(settings);
    this.guard = new PlayerGuard(settings);
  }

  /** From zero to one while the player is measured. */
  get progress(): number {
    return this.calibrator.progress;
  }

  /** Whether the player has a place and a size. Before that, somebody has to find both. */
  get isMeasured(): boolean {
    return this.interpreter !== null;
  }

  get isCovered(): boolean {
    return this.guard.isCovered;
  }

  get isMarching(): boolean {
    return this.isControlling && this.interpreter!.march.isActive;
  }

  get pace(): number {
    return this.isControlling ? this.interpreter!.march.pace : 0;
  }

  get stepsPerMinute(): number {
    return this.isControlling ? this.interpreter!.march.stepsPerMinute : 0;
  }

  get isCrouching(): boolean {
    return this.isControlling && this.interpreter!.isCrouching;
  }

  get side(): Side {
    return this.interpreter?.side ?? 0;
  }

  /** Where the lanes beside the player begin, once the player is measured. */
  get borders(): readonly [number, number] | null {
    return this.interpreter?.borders ?? null;
  }

  get canStart(): boolean {
    return this.stage === 'ready' && this.interpreter!.isReady;
  }

  private get isControlling(): boolean {
    return this.stage === 'running' || this.stage === 'practice';
  }

  setCamera(isWorking: boolean): void {
    if (!isWorking) this.stage = 'no-camera';
    else if (this.stage === 'no-camera') this.recalibrate();
  }

  /** Takes over other thresholds. The player stays measured, but has to stand upright before the next movement. */
  adjust(settings: MotionSettings): void {
    const names = Object.keys(settings) as (keyof MotionSettings)[];
    if (names.every(name => settings[name] === this.settings[name])) return;
    Object.assign(this.settings, settings);
    const { baseline } = this.calibrator;
    // The detectors take their thresholds from the settings and from the sway of the player when they are made.
    if (this.interpreter && baseline) this.interpreter = new MotionInterpreter(this.settings, baseline);
  }

  recalibrate(): void {
    this.interpreter = null;
    this.guard.forget();
    this.restartSearch();
  }

  endPractice(): void {
    if (this.stage !== 'practice') return;
    this.wantsPractice = false;
    this.interpreter!.rearm();
    this.stage = 'ready';
  }

  /** Tries the movements once more, from the first one. */
  beginPractice(): void {
    this.wantsPractice = true;
    this.practised.clear();
    this.practiceLane = 0;
    if (this.stage === 'ready' && !this.isInRun) this.stage = 'practice';
  }

  startRun(now: number): boolean {
    if (!this.canStart) return false;
    this.isInRun = true;
    this.beginCountdown(now);
    return true;
  }

  pause(): void {
    if (!this.isInRun) return;
    this.isPaused = true;
    if (this.interpreter && this.stage !== 'no-camera') this.stage = 'paused';
  }

  resume(): void {
    this.isPaused = false;
    if (this.stage === 'paused') this.stage = 'returning';
  }

  /** Ends the run and drops every movement that has begun. */
  endRun(): void {
    this.isInRun = this.isPaused = false;
    if (!this.interpreter || this.stage === 'no-camera') return;
    this.interpreter.rearm();
    this.stage = 'ready';
  }

  process(pose: Pose, now: number): Gesture | null {
    if (this.stage === 'no-camera') return null;
    const { interpreter } = this;
    if (!interpreter) {
      this.search(pose);
      return null;
    }
    interpreter.jump = this.jump;
    interpreter.lanes = this.lanes;
    interpreter.runnerLane = this.stage === 'practice' ? this.practiceLane : this.runnerLane;
    if (!this.guard.accepts(pose, this.calibrator.baseline!.torso)) {
      this.advance(now);
      return null;
    }
    const gesture = interpreter.process(pose, now);
    if (this.stage === 'practice') {
      this.practise(gesture, interpreter);
      return null;
    }
    this.follow(interpreter, now);
    return this.stage === 'running' ? gesture : null;
  }

  /** Tells that the game stood still for a moment. Without it the player would seem to be gone. */
  excuse(seconds: number): void {
    this.interpreter?.excuse(seconds);
  }

  /** Call it for every drawn picture, so that a camera that stops is noticed. */
  advance(now: number): void {
    if (this.stage === 'no-camera') return;
    if (this.interpreter) {
      this.interpreter.advance(now);
      if (this.stage !== 'practice') this.follow(this.interpreter, now);
    } else if (this.stage !== 'searching' && now - this.lastPose >= this.settings.lostAfter) {
      this.restartSearch();
    }
  }

  private restartSearch(): void {
    this.calibrator.restart();
    this.goodSince = NaN;
    this.practiceLane = 0;
    this.issue = 'no-body';
    this.stage = 'searching';
  }

  private search(pose: Pose): void {
    if (pose.time <= this.lastPose) return;
    this.lastPose = pose.time;
    this.calibrator.lanes = this.lanes;
    this.calibrator.add(pose);
    this.advise(pose.time);
    const { baseline } = this.calibrator;
    if (!baseline) {
      this.stage = this.issue === null ? 'calibrating' : this.issue === 'no-body' ? 'searching' : 'positioning';
      return;
    }
    this.interpreter = new MotionInterpreter(this.settings, baseline);
    this.interpreter.lanes = this.lanes;
    this.interpreter.startNeutral(pose.time);
    if (this.isInRun) this.stage = this.isPaused ? 'paused' : 'returning';
    else this.stage = this.wantsPractice ? 'practice' : 'ready';
  }

  /** Advice that changes with every picture cannot be read. */
  private advise(time: number): void {
    if (this.calibrator.issue === null) {
      if (Number.isNaN(this.goodSince)) this.goodSince = time;
      if (time - this.goodSince >= this.settings.foundAfter) this.issue = null;
    } else if (this.calibrator.progress <= 0) {
      this.goodSince = NaN;
      this.issue = this.calibrator.issue;
    }
  }

  private practise(gesture: Gesture | null, interpreter: MotionInterpreter): void {
    if (gesture) {
      this.seen = gesture;
      this.seenCount++;
    }
    if (gesture === 'jump' || gesture === 'crouch') this.practised.add(gesture);
    else if (gesture) this.practiceLane = interpreter.side;
    if (interpreter.side !== 0) this.practised.add(interpreter.side < 0 ? 'left' : 'right');
    if (interpreter.march.isActive) this.practised.add('march');
    if (this.practised.size === PRACTICE_MOVES.length) this.endPractice();
  }

  private follow(interpreter: MotionInterpreter, now: number): void {
    if (this.stage === 'countdown') this.countdown = Math.max(this.countdownEnd - now, 0);
    if (this.isPaused) this.stage = 'paused';
    else if (interpreter.needsCalibration && this.stage !== 'running') this.recalibrate();
    else if (this.isInRun && interpreter.isLost) this.stage = 'lost';
    else if (this.stage === 'lost' || this.stage === 'returning') {
      if (interpreter.isReady) this.beginCountdown(now);
      else this.stage = 'returning';
    } else if (this.stage === 'countdown' && this.countdown <= 0) {
      this.stage = interpreter.isReady ? 'running' : 'returning';
    }
  }

  /** Starts from a neutral stance again, so that a lean during the countdown moves nothing. */
  private beginCountdown(now: number): void {
    this.interpreter!.rearm();
    this.countdownEnd = now + this.settings.countdown;
    this.countdown = this.settings.countdown;
    this.stage = 'countdown';
  }
}
