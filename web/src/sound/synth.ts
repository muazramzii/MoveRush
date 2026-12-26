import { randomFrom } from '../view/random';

/** Samples in a second. */
export const RATE = 44100;
/** The first and the last moment of every sound are smoothed, so that none begins or ends with a click. */
const RISE = 0.0004;
const FADE = 0.004;

export const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);
export const TURN = Math.PI * 2;

/** Fills a sound of a length from a function of the time. */
export function render(seconds: number, at: (time: number, index: number) => number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.ceil(seconds * RATE));
  const [rise, fade] = [RISE * RATE, FADE * RATE];
  for (let i = 0; i < samples.length; i++) samples[i] = at(i / RATE, i) * Math.min(1, i / rise, (samples.length - 1 - i) / fade);
  return samples;
}

/** White noise that is the same every time. */
export function noise(seed: number): () => number {
  const next = randomFrom(seed);
  return () => next() * 2 - 1;
}

/** A filter that gives the low, the middle and the high part of a signal at once. */
export class Filter {
  low = 0;
  band = 0;
  high = 0;
  private first = 0;
  private second = 0;

  run(input: number, cutoff: number, sharpness = 0.7): this {
    const g = Math.tan((Math.PI * Math.min(cutoff, RATE * 0.45)) / RATE);
    const k = 1 / sharpness;
    const a = 1 / (1 + g * (g + k));
    const v3 = input - this.second;
    const v1 = a * this.first + g * a * v3;
    const v2 = this.second + g * v1;
    this.first = 2 * v1 - this.first;
    this.second = 2 * v2 - this.second;
    this.low = v2;
    this.band = v1;
    this.high = input - k * v1 - v2;
    return this;
  }
}

/** A saw whose jump is rounded, so that high tones do not whistle. */
export class Saw {
  constructor(private phase = 0) {}

  next(frequency: number): number {
    const step = frequency / RATE;
    this.phase = (this.phase + step) % 1;
    const { phase } = this;
    let value = phase * 2 - 1;
    if (phase < step) value -= round(phase / step);
    else if (phase > 1 - step) value += round((1 - phase) / step);
    return value;
  }
}

const round = (share: number) => (1 - share) ** 2;

/** Rises within a time and then falls away at a speed. */
export const strike = (time: number, rise: number, fall: number) => Math.min(1, time / rise) * Math.exp(-time * fall);

/** Holds a tone and lets it go at the end. */
export const hold = (time: number, seconds: number, rise: number, release: number) =>
  Math.min(1, time / rise) * Math.min(1, Math.max(0, (seconds - time) / release));

/** Brings the loudest moment to a level. */
export function level(samples: Float32Array<ArrayBuffer>, peak: number): Float32Array<ArrayBuffer> {
  let most = 0;
  for (const sample of samples) most = Math.max(most, Math.abs(sample));
  if (most > 0) for (let i = 0; i < samples.length; i++) samples[i]! *= peak / most;
  return samples;
}
