import { MotionFlow, type Stage } from '../src/motion/flow';
import type { Side } from '../src/motion/detectors';
import type { Gesture } from '../src/motion/interpreter';
import { motionSettings, type LaneStyle, type MotionSettings } from '../src/motion/settings';
import type { DrawnPlayer } from './drawn-player';

/** Shows a drawn player to the whole recognition, picture by picture. */
export class FlowSession {
  readonly flow: MotionFlow;
  readonly gestures: { gesture: Gesture; time: number }[] = [];
  readonly stages: Stage[] = [];
  played: (gesture: Gesture | null, seconds: number) => void = () => undefined;
  isFrozen = false;
  /** The lane of a runner who does what is recognised, from minus one to one. */
  lane: Side = 0;
  private index = 0;

  constructor(
    private readonly player: DrawnPlayer,
    private readonly rate = 30,
    settings: MotionSettings = motionSettings(),
    lanes: LaneStyle = 'position'
  ) {
    this.flow = new MotionFlow(settings);
    this.flow.lanes = lanes;
  }

  get now(): number {
    return this.index / this.rate;
  }

  until(end: number | (() => boolean), patience = 12): this {
    const limit = typeof end === 'number' ? end : this.now + patience;
    while (this.now < limit && !(typeof end === 'function' && end())) {
      const gesture = this.isFrozen ? null : this.flow.process(this.player.pose(this.now), this.now + 0.02);
      this.flow.advance(this.now + 0.02);
      if (gesture) this.gestures.push({ gesture, time: this.now });
      if (gesture === 'left' || gesture === 'right') {
        this.lane = Math.min(1, Math.max(-1, this.lane + (gesture === 'left' ? -1 : 1))) as Side;
        this.flow.runnerLane = this.lane;
      }
      if (this.stages.at(-1) !== this.flow.stage) this.stages.push(this.flow.stage);
      this.index++;
      this.played(gesture, 1 / this.rate);
    }
    return this;
  }

  /** Measures the player, skips the practice and waits for the end of the countdown. */
  start(): this {
    this.flow.setCamera(true);
    this.until(() => this.flow.stage === 'practice');
    this.flow.endPractice();
    this.until(() => this.flow.canStart);
    this.flow.startRun(this.now);
    return this.until(() => this.flow.stage === 'running');
  }
}

/** For a player whose lines go along with them, so that each lean and each step is one lane. */
export const leaning = (player: DrawnPlayer, rate = 30) => new FlowSession(player, rate, motionSettings(), 'lean');
