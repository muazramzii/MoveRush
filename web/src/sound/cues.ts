import { Filter, hertz, noise, render, strike, TURN } from './synth';

type Sound = Float32Array<ArrayBuffer>;

/** A small bell: a tone that shakes itself bright and calms down. */
const bell = (time: number, pitch: number, fall: number, shine = 2.4) => {
  const f = hertz(pitch);
  return Math.sin(time * TURN * f + shine * Math.exp(-time * fall * 2.2) * Math.sin(time * TURN * f * 2.76)) * strike(time, 0.0012, fall);
};

/** Several tones one after the other: pitch and start of each. */
const tones = (seconds: number, list: readonly (readonly [pitch: number, start: number])[], fall: number, shine = 1.2) => (): Sound =>
  render(seconds, time => list.reduce((sum, [pitch, start]) => sum + (time < start ? 0 : bell(time - start, pitch, fall, shine)), 0));

/** Air that rushes past: a band of noise that wanders. */
const rush = (seconds: number, from: number, to: number, seed: number) => (): Sound => {
  const [air, filter] = [noise(seed), new Filter()];
  return render(seconds, time => {
    const share = time / seconds;
    return filter.run(air(), from * (to / from) ** share, 1.6).band * Math.sin(Math.PI * share ** 0.7) ** 2;
  });
};

function coin(): Sound {
  return render(0.3, time => 0.55 * bell(time, 86, 17) + (time < 0.045 ? 0 : 0.9 * bell(time - 0.045, 93, 13)));
}

function jump(): Sound {
  const [air, filter] = [noise(31), new Filter()];
  let phase = 0;
  return render(0.26, time => {
    phase += (210 + 620 * (time / 0.26) ** 0.7) / 44100;
    return (Math.sin(phase * TURN) * 0.7 + filter.run(air(), 1400 + 5000 * time, 1.2).band * 0.5) * strike(time, 0.006, 9) * (1 - time / 0.26);
  });
}

function land(): Sound {
  const [dirt, filter] = [noise(32), new Filter()];
  let phase = 0;
  return render(0.2, time => {
    phase += (62 + 90 * Math.exp(-time * 50)) / 44100;
    return Math.sin(phase * TURN) * strike(time, 0.001, 24) + filter.run(dirt(), 900, 0.7).band * strike(time, 0.004, 32) * 0.8;
  });
}

/** Wood, cloth and a low blow. Clear, but nobody gets a fright. */
function crash(): Sound {
  const [dirt, filter, planks] = [noise(33), new Filter(), [212, 347, 489, 731]];
  let phase = 0;
  return render(0.85, time => {
    phase += (44 + 95 * Math.exp(-time * 24)) / 44100;
    const rattle = [0, 0.07, 0.16].reduce((sum, start, i) => sum + (time < start ? 0 : planks.reduce((all, f, k) => all + Math.sin((time - start) * TURN * f * (1 + i * 0.13)) * Math.exp(-(time - start) * (26 + k * 9)), 0) * (0.34 - i * 0.09)), 0);
    return Math.tanh(1.5 * Math.sin(phase * TURN) * strike(time, 0.002, 7)) + rattle + filter.run(dirt(), 700, 0.6).low * strike(time, 0.002, 12) * 0.6;
  });
}

/** The stamp comes down on the paper when its picture does, and a small chord follows. */
function stamp(): Sound {
  const down = 0.5;
  const [paper, filter] = [noise(36), new Filter()];
  let phase = 0;
  return render(1.7, time => {
    if (time < down) return 0;
    const t = time - down;
    phase += (70 + 110 * Math.exp(-t * 45)) / 44100;
    const thump = Math.sin(phase * TURN) * strike(t, 0.001, 20) * 1.5 + filter.run(paper(), 1500, 0.8).band * strike(t, 0.001, 38);
    return thump + [78, 81, 86].reduce((sum, pitch, i) => sum + (t < 0.12 + i * 0.07 ? 0 : 0.5 * bell(t - 0.12 - i * 0.07, pitch, 5, 1.2)), 0);
  });
}

/** Two tones that sink: something is missing. */
const lost = tones(0.7, [[74, 0], [69, 0.17]], 7, 0.5);
const found = tones(0.6, [[69, 0], [74, 0.1], [78, 0.2]], 9, 0.8);

/** Short sounds that answer the player. All tones belong to the scale that the music uses too. */
export const CUES = {
  focus: tones(0.09, [[86, 0]], 48, 0.4),
  confirm: tones(0.34, [[74, 0], [81, 0.07]], 15),
  cancel: tones(0.3, [[74, 0], [69, 0.07]], 17, 0.7),
  ready: tones(0.9, [[74, 0], [78, 0.09], [81, 0.18], [86, 0.27]], 8),
  gesture: tones(0.4, [[81, 0], [86, 0.06]], 13),
  count: tones(0.34, [[69, 0]], 13, 1.8),
  go: tones(0.95, [[74, 0], [78, 0], [81, 0], [86, 0.02]], 5.5, 2),
  lost,
  found,
  coin,
  swish: rush(0.2, 700, 3600, 34),
  duck: rush(0.28, 2400, 420, 35),
  jump,
  land,
  hit: crash,
  stamp,
  /** The end of a run: the last bar of the melody comes home. */
  over: tones(1.9, [[69, 0], [71, 0.15], [74, 0.3], [78, 0.45], [74, 0.72], [66, 0.72], [62, 0.72]], 3.2, 0.9),
  /** The finish: up the chord and a bright end. */
  finish: tones(2, [[69, 0], [74, 0.12], [78, 0.24], [81, 0.36], [86, 0.6], [81, 0.6], [74, 0.6]], 3.2, 1.3),
  record: tones(2.3, [[74, 0], [74, 0.13], [76, 0.2], [78, 0.4], [81, 0.66], [86, 0.79], [81, 1.05], [78, 1.05], [90, 1.05]], 3, 1.6)
} as const;

export type CueName = keyof typeof CUES;
