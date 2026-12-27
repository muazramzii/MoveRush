import { seesTorso, type Pose } from '../motion/body';
import { ConfirmGesture } from '../motion/confirm';
import type { Side } from '../motion/detectors';
import type { MotionFlow, Stage } from '../motion/flow';
import type { Gesture } from '../motion/interpreter';
import type { MotionSettings } from '../motion/settings';
import { SwipeGesture } from '../motion/swipe';
import type { Mode } from '../sim/modes';
import { Command } from '../sim/rules';
import { Session } from '../sim/session';

export type Input = 'camera' | 'keyboard';

export type Phase =
  | 'idle'
  /** The camera looks for the player, measures them and lets them practise. */
  | 'setup'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'lost'
  /** The world stands still and the runner stumbles. */
  | 'crashed'
  | 'result';

export type GameEvent =
  | { readonly type: 'phase'; readonly phase: Phase; readonly before: Phase }
  | { readonly type: 'count'; readonly left: number }
  | { readonly type: 'move'; readonly command: Command }
  /** The camera has seen a movement, whether or not the runner can follow it. */
  | { readonly type: 'seen'; readonly gesture: Gesture }
  | { readonly type: 'coins'; readonly count: number }
  /** An obstacle is behind the runner. In training it may have been hit. */
  | { readonly type: 'cleared'; readonly wasHit: boolean }
  /** A hit in training, which goes on. */
  | { readonly type: 'missed' }
  | { readonly type: 'confirm' }
  /** One hand went to a side, on a screen with a choice. */
  | { readonly type: 'swipe'; readonly side: Side };

const COUNTDOWN = 3;
const CRASH_SECONDS = 1.3;
const LONGEST_FRAME = 1;
/** A picture that takes this long holds up the poses as well. */
const STALL = 0.15;

const COMMANDS: Record<Gesture, Command> = {
  left: Command.Left,
  right: Command.Right,
  jump: Command.Jump,
  crouch: Command.Duck
};

const PHASES: Record<Stage, Phase> = {
  'no-camera': 'lost',
  searching: 'lost',
  positioning: 'lost',
  calibrating: 'lost',
  practice: 'setup',
  ready: 'setup',
  countdown: 'countdown',
  running: 'playing',
  lost: 'lost',
  returning: 'lost',
  paused: 'paused'
};

/** One player, one run at a time. Knows nothing about screens, sound or the graphics. */
export class Game {
  phase: Phase = 'idle';
  input: Input = 'keyboard';
  session: Session | null = null;
  /** Seconds until the run begins or goes on. */
  countdown = 0;
  /** False makes the runner move only while the player marches. */
  isAlwaysRunning = true;
  onEvent: (event: GameEvent) => void = () => undefined;
  readonly confirm: ConfirmGesture;
  private browses = false;
  private readonly swipe: SwipeGesture;
  private lastSeen = -Infinity;
  private isStarted = false;
  private isAgreed = false;
  private isDucking = false;
  private lastUpdate = NaN;
  private countdownEnd = 0;
  private endedAt = 0;
  private lastCount = 0;

  constructor(
    readonly flow: MotionFlow,
    private readonly settings: MotionSettings
  ) {
    this.confirm = new ConfirmGesture(settings);
    this.swipe = new SwipeGesture(settings);
  }

  /** Somebody in front of the camera looks for the next run. */
  get isBrowsing(): boolean {
    return this.browses;
  }

  get isRunOver(): boolean {
    return this.phase === 'crashed' || this.phase === 'result';
  }

  /** Begins a fresh run. Nothing of the last one is kept, except how the player was measured. */
  play(seed: number, input: Input, now: number, mode: Mode = 'ranked'): void {
    this.flow.endRun();
    this.input = input;
    this.session = new Session(seed, mode);
    this.isStarted = this.isDucking = this.browses = false;
    this.lastUpdate = now;
    this.lastCount = 0;
    this.countdown = 0;
    // Somebody who presses for another run is ready. Somebody who was just measured says so first.
    this.isAgreed = this.flow.stage === 'ready';
    if (input === 'keyboard') this.beginCountdown(now);
    else this.enter('setup');
  }

  /** Whether the player only has to say that the run may begin. */
  get isWaitingForPlayer(): boolean {
    return this.phase === 'setup' && this.flow.stage === 'ready' && !this.isAgreed;
  }

  /** The player wants to begin. The countdown starts once they stand upright. */
  go(): void {
    if (this.phase === 'setup' && this.flow.stage === 'ready') this.isAgreed = true;
  }

  /** Tries the movements once more. Somebody who does so has not decided to run yet. */
  practise(): void {
    if (this.phase !== 'setup') return;
    this.isAgreed = false;
    this.flow.beginPractice();
  }

  quit(): void {
    this.flow.endRun();
    this.session = null;
    this.isStarted = this.isDucking = this.browses = false;
    this.enter('idle');
  }

  pause(): void {
    if (this.phase !== 'playing' && this.phase !== 'countdown' && this.phase !== 'lost') return;
    if (this.input === 'camera') this.flow.pause();
    if (this.session) this.session.isPaused = true;
    this.enter('paused');
  }

  /** Goes on after a countdown. */
  resume(now: number): void {
    if (this.phase !== 'paused') return;
    if (this.input === 'keyboard') this.beginCountdown(now);
    else this.flow.resume();
  }

  /** Seconds since the player was in the picture. */
  unseenFor(now: number): number {
    return now - this.lastSeen;
  }

  /** The hands of the player press the buttons of the next screens. */
  browse(now: number): void {
    this.browses = true;
    this.lastSeen = now;
  }

  /** A pose of the player. */
  see(pose: Pose, now: number): void {
    if (seesTorso(pose, this.settings)) this.lastSeen = now;
    const { run } = this.session ?? {};
    if (run) this.flow.runnerLane = (run.targetLane - 1) as -1 | 0 | 1;
    const gesture = this.flow.process(pose, now);
    if (this.phase === 'playing' && this.input === 'camera') {
      if (!gesture) return;
      this.onEvent({ type: 'seen', gesture });
      this.press(COMMANDS[gesture]);
      return;
    }
    const hasChoice = this.phase === 'result' || this.phase === 'paused' || this.isBrowsing;
    if (!hasChoice && !this.isWaitingForPlayer) {
      this.confirm.reset();
      this.swipe.reset();
      return;
    }
    const side = hasChoice ? this.swipe.add(pose) : 0;
    if (side !== 0) this.onEvent({ type: 'swipe', side });
    if (this.confirm.add(pose)) this.onEvent({ type: 'confirm' });
  }

  /** A key. In a run with the camera it helps to look for errors, and the run does not count any more. */
  key(command: Command): void {
    if (this.phase !== 'playing') return;
    if (this.input === 'camera') this.session?.reportInputChange();
    this.press(command);
  }

  duck(isDown: boolean): void {
    if (this.input === 'keyboard') this.isDucking = isDown;
  }

  /** Call it for every drawn picture. */
  update(now: number): void {
    const seconds = Math.min(Math.max(now - this.lastUpdate, 0), LONGEST_FRAME);
    this.lastUpdate = now;
    if (seconds > STALL) this.flow.excuse(seconds);
    this.flow.advance(now);
    if (this.phase === 'crashed' && now - this.endedAt >= CRASH_SECONDS) this.enter('result');
    if (!this.session || this.isRunOver || this.phase === 'idle') return;
    if (this.input === 'camera') this.followPlayer(now);
    else if (this.phase === 'countdown') this.countDown(this.countdownEnd - now, 'playing');
    this.session.isPaused = this.phase !== 'playing';
    if (this.isStarted) this.advance(this.session, seconds, now);
  }

  private advance(session: Session, seconds: number, now: number): void {
    const { run } = session;
    const { coins, cleared } = run;
    const missed = run.missed.size;
    if (this.phase === 'playing') {
      const isMarching = this.input === 'keyboard' || this.isAlwaysRunning || this.flow.isMarching;
      session.setMarching(isMarching);
      session.setDucking(this.input === 'camera' ? this.flow.isCrouching : this.isDucking);
    }
    session.advance(seconds);
    if (run.coins > coins) this.onEvent({ type: 'coins', count: run.coins - coins });
    if (run.missed.size > missed) this.onEvent({ type: 'missed' });
    if (run.cleared > cleared) this.onEvent({ type: 'cleared', wasHit: run.missed.has(run.course.rows[run.cleared - 1]!) });
    if (!run.isFinished) return;
    this.endedAt = now;
    this.isStarted = this.isDucking = false;
    this.flow.endRun();
    this.confirm.reset();
    this.enter(run.isCrashed ? 'crashed' : 'result');
  }

  private followPlayer(now: number): void {
    const { flow } = this;
    if (!this.isStarted) {
      if (this.isAgreed && flow.canStart && flow.startRun(now)) this.isStarted = true;
      else {
        this.enter('setup');
        return;
      }
    }
    const phase = PHASES[flow.stage];
    if (phase === 'countdown') this.countDown(flow.countdown, 'countdown');
    else if (phase !== 'setup') this.enter(phase);
  }

  private beginCountdown(now: number): void {
    this.isStarted = true;
    this.countdownEnd = now + COUNTDOWN;
    this.countDown(COUNTDOWN, 'countdown');
  }

  private countDown(left: number, after: Phase): void {
    this.countdown = Math.max(left, 0);
    if (left <= 0) {
      this.enter(after);
      return;
    }
    const count = Math.ceil(left);
    if (this.phase !== 'countdown') this.lastCount = 0;
    this.enter('countdown');
    if (count === this.lastCount) return;
    this.lastCount = count;
    this.onEvent({ type: 'count', left: count });
  }

  private press(command: Command): void {
    // Ducking follows the body in every picture, because it lasts.
    if (command !== Command.Duck && !this.session!.press(command)) return;
    this.onEvent({ type: 'move', command });
  }

  private enter(phase: Phase): void {
    if (phase === this.phase) return;
    const before = this.phase;
    this.phase = phase;
    this.confirm.reset();
    this.swipe.reset();
    this.onEvent({ type: 'phase', phase, before });
  }
}

/** A seed for a run that is not ranked. */
export const randomSeed = () => Math.floor(Math.random() * 0x7fffffff);
