import { Filter, hertz, hold, noise, RATE, render, Saw, strike, TURN } from './synth';

type Sound = Float32Array<ArrayBuffer>;

/** A wooden bar: the tone, its double octave and a short knock. */
function marimba(pitch: number): Sound {
  const f = hertz(pitch);
  const [knock, wooden] = [noise(21), new Filter()];
  const long = 2.6 + (pitch - 60) * 0.11;
  return render(1.1, time => {
    const tone = Math.sin(time * TURN * f) * Math.exp(-time * long);
    const double = Math.sin(time * TURN * f * 3.98) * Math.exp(-time * long * 3.4) * 0.42;
    const high = Math.sin(time * TURN * f * 9.6) * Math.exp(-time * 34) * 0.16;
    return (tone + double + high) * Math.min(1, time / 0.0015) + wooden.run(knock(), 2600, 0.8).band * 0.5 * Math.exp(-time * 150);
  });
}

/** Bamboo tubes in a frame that is shaken: the same tone again and again, softer each time. */
function bamboo(pitch: number): Sound {
  const f = hertz(pitch);
  const knock = noise(22);
  return render(0.62, time => {
    const shake = (time * 13) % 1;
    const again = Math.exp(-shake * 3.4) * Math.min(1, shake / 0.012 + (time < 0.01 ? 1 : 0));
    const tone = Math.sin(time * TURN * f) + 0.55 * Math.sin(time * TURN * f * 2) + 0.12 * Math.sin(time * TURN * f * 5.1);
    return (tone * again + knock() * 0.16 * Math.exp(-shake * 40)) * strike(time, 0.002, 4.4);
  });
}

/** A string that is plucked: noise that runs round and gets softer. */
function string(pitch: number): Sound {
  const size = RATE / hertz(pitch) - 0.5;
  const whole = Math.floor(size);
  const part = size - whole;
  const [hiss, soft] = [noise(23), new Filter()];
  const line = Float32Array.from({ length: whole + 1 }, () => soft.run(hiss(), 7500).low);
  const middle = line.reduce((sum, value) => sum + value, 0) / line.length;
  for (let i = 0; i < line.length; i++) line[i]! -= middle;
  let place = 0;
  let before = 0;
  return render(1.2, time => {
    const next = (place + 1) % line.length;
    const now = line[place]! * (1 - part) + line[next]! * part;
    line[place] = (now * 0.68 + before * 0.32) * 0.9965;
    before = now;
    place = next;
    return now * Math.min(1, time / 0.001);
  });
}

/** Two saws behind a filter that closes quickly. Bright and short. */
function keys(pitch: number): Sound {
  const f = hertz(pitch);
  const [one, two, filter] = [new Saw(), new Saw(0.37), new Filter()];
  return render(0.7, time => {
    const raw = one.next(f * 1.003) + two.next(f * 0.997);
    return filter.run(raw * 0.5, f * 1.9 + 6800 * Math.exp(-time * 13), 1.2).low * strike(time, 0.002, 5.4);
  });
}

function bass(pitch: number): Sound {
  const f = hertz(pitch);
  const [saw, filter] = [new Saw(0.5), new Filter()];
  return render(0.9, time => {
    const round = Math.sin(time * TURN * f);
    const edge = filter.run(saw.next(f), 180 + 1100 * Math.exp(-time * 17), 0.9).low;
    return Math.tanh(1.25 * (round * 0.8 + edge * 0.7)) * strike(time, 0.004, 2.4);
  });
}

/** Air in a wide pipe, with a little shaking of the tone after a moment. */
function flute(pitch: number): Sound {
  const f = hertz(pitch);
  const [air, filter] = [noise(24), new Filter()];
  let phase = 0;
  return render(1.7, time => {
    const shake = Math.min(1, Math.max(0, time - 0.18) * 4) * 0.0055 * Math.sin(time * TURN * 5.3);
    phase += (f * (1 + shake)) / RATE;
    const tone = Math.sin(phase * TURN) + 0.24 * Math.sin(phase * TURN * 2) + 0.09 * Math.sin(phase * TURN * 3);
    return (tone + filter.run(air(), f * 2.1, 3).band * 0.16) * hold(time, 1.7, 0.035, 0.3);
  });
}

/** A soft carpet of sound that lasts for a whole bar and longer. */
function pad(pitch: number): Sound {
  const f = hertz(pitch);
  const saws = [0.996, 1, 1.0045].map((shift, i) => ({ saw: new Saw(i * 0.31), f: f * shift }));
  const filter = new Filter();
  return render(3.4, time => {
    const raw = saws.reduce((sum, { saw, f: own }) => sum + saw.next(own), 0) / 3;
    return filter.run(raw, 620 + 260 * Math.sin(time * 1.7), 0.7).low * hold(time, 3.4, 0.45, 1.1);
  });
}

export const INSTRUMENTS = { marimba, bamboo, string, keys, bass, flute, pad } as const;
