import { notesOf, secondsOfBar, STEPS, type Fullness, type Note, type Song } from './score';
import { draw, keyOf, nearest } from './sounds';
import { RATE } from './synth';

export type Channels = [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>];

/** Notes ring on after their bar. The next bar begins underneath. */
export const TAIL = 2.2;
const FADE = 0.12;
/** Seconds in which a note that has ended falls to about a third. */
const RELEASE = 0.06;

/** Keeps every sound that was drawn once. */
export class Orchestra {
  private readonly drawn = new Map<string, Float32Array<ArrayBuffer>>();

  /** All notes of one bar in one piece, with their tails. */
  bar(song: Song, bar: number, fullness: Fullness): Channels {
    const seconds = secondsOfBar(song);
    const size = Math.ceil((seconds + TAIL) * RATE);
    const out: Channels = [new Float32Array(size), new Float32Array(size)];
    for (const note of notesOf(song, bar, fullness)) this.add(out, note, seconds / STEPS);
    const fade = FADE * RATE;
    for (const channel of out) for (let i = Math.floor(size - fade); i < size; i++) channel[i]! *= (size - 1 - i) / fade;
    return out;
  }

  private add([left, right]: Channels, { sound, step, pitch, gain, length, side }: Note, seconds: number): void {
    const near = pitch === null ? null : nearest(pitch);
    const samples = this.take(sound, near);
    const speed = pitch === null || near === null ? 1 : 2 ** ((pitch - near) / 12);
    const start = Math.round(step * seconds * RATE);
    const end = length === null ? Infinity : length * seconds * RATE;
    // The same loudness wherever the sound stands.
    const angle = ((side + 1) * Math.PI) / 4;
    const [toLeft, toRight] = [gain * Math.cos(angle), gain * Math.sin(angle)];
    const softer = Math.exp(-1 / (RELEASE * RATE));
    const last = Math.min(Math.floor((samples.length - 2) / speed), left.length - 1 - start);
    let release = 1;
    for (let i = 0; i <= last; i++) {
      if (i > end) release *= softer;
      if (release < 0.001) return;
      const place = i * speed;
      const whole = Math.floor(place);
      const value = (samples[whole]! + (samples[whole + 1]! - samples[whole]!) * (place - whole)) * release;
      left[start + i]! += value * toLeft;
      right[start + i]! += value * toRight;
    }
  }

  private take(sound: Note['sound'], pitch: number | null): Float32Array<ArrayBuffer> {
    const key = keyOf(sound, pitch);
    let samples = this.drawn.get(key);
    if (!samples) this.drawn.set(key, (samples = draw(sound, pitch)));
    return samples;
  }
}
