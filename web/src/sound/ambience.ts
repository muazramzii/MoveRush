import type { WorldId } from '../view/worlds/plan';
import { randomFrom } from '../view/random';
import type { Channels } from './mixdown';
import { Filter, level, noise, RATE, TURN } from './synth';

/** What can be heard in a place while nobody plays music. Each number is a loudness from 0 to 1. */
interface Place {
  readonly wind: number;
  readonly insects: number;
  /** A city far away: a low hum that never stops. */
  readonly hum?: number;
  /** The sea: a soft wave every few seconds. */
  readonly waves?: number;
  /** Water that runs past. */
  readonly stream?: number;
  /** Calls in a minute, and how high they are in hertz. */
  readonly birds: readonly { readonly calls: number; readonly pitch: number; readonly syllables: number }[];
}

const PLACES: Readonly<Record<WorldId, Place>> = {
  sawah: { wind: 0.5, insects: 0.5, birds: [{ calls: 12, pitch: 3100, syllables: 3 }] },
  kampung: { wind: 0.3, insects: 0.28, birds: [{ calls: 10, pitch: 2300, syllables: 2 }, { calls: 14, pitch: 3700, syllables: 5 }] },
  metro: { wind: 0.35, insects: 0.06, hum: 0.5, birds: [{ calls: 4, pitch: 2600, syllables: 2 }] },
  heritage: { wind: 0.22, insects: 0.03, hum: 0.12, stream: 0.22, birds: [{ calls: 12, pitch: 2900, syllables: 2 }, { calls: 5, pitch: 2100, syllables: 3 }] },
  coast: { wind: 0.42, insects: 0.03, waves: 0.55, birds: [{ calls: 5, pitch: 1700, syllables: 3 }] },
  borneo: { wind: 0.2, insects: 0.75, stream: 0.14, birds: [{ calls: 14, pitch: 2500, syllables: 4 }, { calls: 8, pitch: 1500, syllables: 2 }, { calls: 10, pitch: 4100, syllables: 6 }] },
  penang: { wind: 0.28, insects: 0.03, hum: 0.26, waves: 0.16, birds: [{ calls: 9, pitch: 3300, syllables: 2 }] },
  river: { wind: 0.24, insects: 0.4, stream: 0.42, birds: [{ calls: 9, pitch: 2700, syllables: 3 }, { calls: 5, pitch: 1300, syllables: 2 }] }
};

/** Length of the loop. */
const SECONDS = 24;
/** The end runs into the beginning over this time. */
const SEAM = 2;
const PEAK = 0.5;

/** Every name gives other birds. */
const seedOf = (name: string) => Array.from(name).reduce((sum, letter) => Math.imul(sum, 31) + letter.charCodeAt(0), 7);

/** The sound of a place. It can be repeated without anybody hearing where it begins. */
export function ambienceOf(world: WorldId): Channels {
  const place = PLACES[world];
  const next = randomFrom(seedOf(world));
  const channels = [0, 1].map(side => bed(place, side)) as Channels;
  for (const { calls, pitch, syllables } of place.birds) {
    const count = Math.round((calls * SECONDS) / 60);
    for (let i = 0; i < count; i++) sing(channels, ((i + next() * 0.8) / count) * SECONDS, pitch * (0.92 + next() * 0.16), syllables, next);
  }
  return channels.map(channel => level(channel, PEAK)) as Channels;
}

function bed({ wind, insects, hum = 0, waves = 0, stream = 0 }: Place, side: number): Float32Array<ArrayBuffer> {
  const [air, low, leaves, street, surf, brook] = [noise(40 + side), new Filter(), new Filter(), new Filter(), new Filter(), new Filter()];
  const long = new Float32Array((SECONDS + SEAM) * RATE);
  for (let i = 0; i < long.length; i++) {
    const time = i / RATE;
    const hiss = air();
    // Gusts whose lengths fit into the loop, so that it closes.
    const gust = 0.6 + 0.25 * Math.sin((time * TURN * 2) / SECONDS + side) + 0.15 * Math.sin((time * TURN * 5) / SECONDS + side * 2);
    const breeze = low.run(hiss, 260 + 240 * gust).low * 0.9 + leaves.run(hiss, 3400, 0.8).band * 0.07 * gust;
    const traffic = hum > 0 ? street.run(hiss, 170 + 60 * gust, 1.4).band * hum * 1.5 : 0;
    // A wave comes quickly and runs back slowly. Four of them fit into the loop.
    const swell = ((time * 4) / SECONDS + side * 0.06) % 1;
    const wave = Math.min(1, swell / 0.22) ** 2 * Math.exp(-Math.max(0, swell - 0.22) * 4.6);
    const sea = waves > 0 ? surf.run(hiss, 380 + 900 * wave, 0.7).low * (0.18 + wave) * waves * 0.9 : 0;
    const ripple = 0.7 + 0.18 * Math.sin((time * TURN * 41) / SECONDS + side * 2) + 0.12 * Math.sin((time * TURN * 97) / SECONDS);
    const water = stream > 0 ? brook.run(hiss, 780 + 420 * ripple, 1.1).band * ripple * stream * 0.55 : 0;
    long[i] = traffic + sea + water + wind * breeze * gust + insects * chirp(time + side * 0.31, side) * 0.05;
  }
  const loop = long.slice(0, SECONDS * RATE);
  const seam = SEAM * RATE;
  for (let i = 0; i < seam; i++) {
    const share = i / seam;
    loop[i] = long[i]! * Math.sqrt(share) + long[loop.length + i]! * Math.sqrt(1 - share);
  }
  return loop;
}

/** Three quick pulses, then a rest, as crickets do it. */
function chirp(time: number, side: number): number {
  const beat = (time * 1.5) % 1;
  const pulse = (beat * 9) % 1;
  if (beat > 1 / 3) return 0;
  return Math.sin(time * TURN * (4350 + side * 260)) * Math.sin(Math.PI * pulse) ** 2;
}

/** A short call that wraps round the end of the loop. */
function sing(channels: Channels, start: number, pitch: number, syllables: number, next: () => number): void {
  const right = 0.2 + next() * 0.6;
  const loudness = 0.05 + next() * 0.07;
  let from = start;
  for (let k = 0; k < syllables; k++) {
    const seconds = 0.07 + next() * 0.09;
    const bend = (next() - 0.35) * 0.45;
    let phase = 0;
    for (let i = 0; i < seconds * RATE; i++) {
      const share = i / (seconds * RATE);
      phase += (pitch * (1 + bend * Math.sin(Math.PI * share))) / RATE;
      const value = Math.sin(phase * TURN) * Math.sin(Math.PI * share) ** 2 * loudness;
      const at = (Math.round(from * RATE) + i) % (SECONDS * RATE);
      channels[0][at]! += value * (1 - right);
      channels[1][at]! += value * right;
    }
    from += seconds + 0.04 + next() * 0.05;
  }
}
