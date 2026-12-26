import type { Quality } from './stage';

/** One step of the picture: which effects it has and how many of the pixels it draws. */
export interface Level {
  readonly quality: Quality;
  readonly pixels: number;
}

const LEVELS: readonly Level[] = [
  { quality: 'medium', pixels: 1 },
  { quality: 'low', pixels: 1 },
  { quality: 'low', pixels: 0.62 }
];
const FRAMES = 90;
/** Slower than this is visibly not smooth on a display with 60 pictures per second. */
const SLOW = 21;
/** A tab in the background or a stop of the whole computer says nothing about the graphics card. */
const PAUSE = 400;
const WORTH = 0.88;

/**
 * Finds the best picture that a computer can still draw smoothly. When less detail does not help,
 * something else is the limit, such as a display with 30 pictures per second, and the detail returns.
 */
export class AdaptiveQuality {
  private times: number[] = [];
  private step = 0;
  private before = 0;
  private isSettled = false;

  constructor(private readonly apply: (level: Level) => void) {}

  restart(): void {
    this.step = 0;
    this.isSettled = false;
    this.times = [];
    this.apply(LEVELS[0]!);
  }

  add(milliseconds: number): void {
    if (this.isSettled || milliseconds > PAUSE) return;
    this.times.push(milliseconds);
    if (this.times.length < FRAMES) return;
    const typical = this.times.sort((a, b) => a - b)[FRAMES >> 1]!;
    this.times = [];
    const hasHelped = this.step === 0 || typical < this.before * WORTH;
    if (!hasHelped) {
      this.isSettled = true;
      this.use(this.step - 1);
    } else if (typical > SLOW && this.step < LEVELS.length - 1) {
      this.before = typical;
      this.use(this.step + 1);
    }
  }

  private use(step: number): void {
    this.step = step;
    this.apply(LEVELS[step]!);
  }
}
