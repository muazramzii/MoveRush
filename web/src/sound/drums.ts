import { Filter, noise, render, strike, TURN } from './synth';

type Sound = Float32Array<ArrayBuffer>;

function kick(): Sound {
  let phase = 0;
  const click = noise(1);
  return render(0.34, time => {
    phase += (46 + 120 * Math.exp(-time * 42)) / 44100;
    return Math.tanh(1.7 * Math.sin(phase * TURN) * strike(time, 0.001, 9.5)) + click() * 0.25 * Math.exp(-time * 420);
  });
}

function snare(): Sound {
  const [hiss, filter] = [noise(2), new Filter()];
  return render(0.24, time => {
    const body = Math.sin(time * TURN * 188) * Math.exp(-time * 26) + 0.5 * Math.sin(time * TURN * 331) * Math.exp(-time * 38);
    return 0.55 * body + 0.9 * filter.run(hiss(), 2600, 0.6).band * strike(time, 0.0008, 19);
  });
}

/** A few hands that do not meet exactly. */
function clap(): Sound {
  const [hiss, filter] = [noise(3), new Filter()];
  return render(0.26, time => {
    const hands = [0, 0.011, 0.021].reduce((sum, start) => sum + (time < start ? 0 : Math.exp(-(time - start) * 210)), 0);
    const room = time < 0.026 ? 0 : 0.7 * Math.exp(-(time - 0.026) * 21);
    return filter.run(hiss(), 1350, 1.5).band * (hands + room);
  });
}

const hat = (seconds: number, fall: number) => (): Sound => {
  const [hiss, filter] = [noise(4), new Filter()];
  return render(seconds, time => {
    const metal = [3170, 4210, 5430, 6790].reduce((sum, f) => sum + Math.sign(Math.sin(time * TURN * f)), 0) * 0.12;
    return filter.run(hiss() * 0.7 + metal, 8200, 0.8).high * strike(time, 0.0006, fall);
  });
};

function shaker(): Sound {
  const [hiss, filter] = [noise(5), new Filter()];
  return render(0.11, time => filter.run(hiss(), 5600, 1.1).band * strike(time, 0.018, 42));
}

/** A skin that is hit in the middle or at the rim. The numbers are those of a round membrane. */
const skin = (frequency: number, fall: number, slap: number, seed: number) => (): Sound => {
  const [hiss, filter] = [noise(seed), new Filter()];
  const modes = [1, 1.593, 2.136, 2.653, 3.156];
  return render(0.42, time => {
    const bend = 1 + 0.16 * Math.exp(-time * 34);
    const tone = modes.reduce((sum, mode, i) => sum + Math.sin(time * TURN * frequency * mode * bend) * Math.exp(-time * fall * (1 + i * 0.9)) * (i === 0 ? 1 : 0.42 / i), 0);
    return tone * Math.min(1, time / 0.0008) + slap * filter.run(hiss(), 1900, 0.9).band * Math.exp(-time * 95);
  });
};

const wood = (frequency: number) => (): Sound =>
  render(0.12, time => (Math.sin(time * TURN * frequency) + 0.5 * Math.sin(time * TURN * frequency * 2.71)) * strike(time, 0.0007, 52));

/** Grows out of nothing before a new part begins. */
function rise(): Sound {
  const [hiss, filter] = [noise(9), new Filter()];
  return render(1.8, time => filter.run(hiss(), 500 + 5200 * (time / 1.8) ** 2, 1.4).band * (time / 1.8) ** 2);
}

function crash(): Sound {
  const [hiss, filter] = [noise(10), new Filter()];
  return render(1.7, time => filter.run(hiss(), 5200, 0.6).high * strike(time, 0.002, 2.9));
}

export const DRUMS = {
  kick,
  snare,
  clap,
  hat: hat(0.07, 62),
  openHat: hat(0.3, 13),
  shaker,
  dum: skin(98, 9, 0.35, 6),
  tak: skin(262, 21, 1.1, 7),
  tek: skin(410, 34, 1.3, 8),
  wood: wood(880),
  woodLow: wood(610),
  rise,
  crash
} as const;
