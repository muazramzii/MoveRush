import { CUES } from './cues';
import { DRUMS } from './drums';
import { INSTRUMENTS } from './instruments';
import { level } from './synth';

export type SoundName = keyof typeof DRUMS | keyof typeof INSTRUMENTS | keyof typeof CUES;

/** Instruments are drawn for every third pitch. The ones between are played a little faster or slower. */
const APART = 3;
export const nearest = (pitch: number) => Math.round(pitch / APART) * APART;

export const keyOf = (name: SoundName, pitch: number | null) => (pitch === null ? name : `${name} ${pitch}`);

/** Draws one sound. It takes some milliseconds, so the page lets a worker do it. */
export function draw(name: SoundName, pitch: number | null): Float32Array<ArrayBuffer> {
  if (name in INSTRUMENTS) return level(INSTRUMENTS[name as keyof typeof INSTRUMENTS](pitch ?? 60), 0.8);
  const shape = { ...DRUMS, ...CUES }[name as keyof typeof DRUMS | keyof typeof CUES];
  return level(shape(), 0.8);
}
