import type { CueName } from './cues';
import type { Bus, Mixer } from './mixer';
import type { Studio } from './studio';

interface Manner {
  /** Share of the usual loudness of the sound. */
  readonly gain?: number;
  /** Speed of the sound. Twice as fast is an octave higher. */
  readonly rate?: number;
  /** From -1 on the left to 1 on the right. */
  readonly side?: number;
}

/** How loud each sound is next to the others. What happens often is softer than what happens once. */
const BALANCE: Readonly<Record<CueName, number>> = {
  focus: 0.5,
  confirm: 1,
  cancel: 1,
  ready: 0.6,
  gesture: 0.6,
  count: 0.8,
  go: 1,
  lost: 0.7,
  found: 0.6,
  coin: 0.42,
  swish: 0.5,
  duck: 0.5,
  jump: 0.45,
  land: 0.5,
  hit: 1,
  over: 0.7,
  finish: 0.7,
  record: 0.7,
  stamp: 0.7
};

/** As many short sounds may be heard at once on a bus. */
const MOST = 8;

interface Voice {
  readonly gain: GainNode;
  readonly pan: StereoPannerNode;
  source: AudioBufferSourceNode | null;
}

/** Plays short sounds through a fixed number of voices. When all are busy, the oldest gives way. */
export class Voices {
  private readonly voices: Voice[];
  private next = 0;

  constructor(
    private readonly mixer: Mixer,
    bus: Bus,
    private readonly library: Library
  ) {
    const { context } = mixer;
    this.voices = Array.from({ length: MOST }, () => {
      const voice = { gain: new GainNode(context), pan: new StereoPannerNode(context), source: null };
      voice.gain.connect(voice.pan).connect(mixer.into(bus));
      return voice;
    });
  }

  play(name: CueName, { gain = 1, rate = 1, side = 0 }: Manner = {}): void {
    const buffer = this.library.get(name);
    // A sound that is not made yet would come too late to mean anything.
    if (!buffer) return;
    const voice = this.voices[this.next]!;
    this.next = (this.next + 1) % MOST;
    voice.source?.stop();
    voice.gain.gain.value = gain * BALANCE[name];
    voice.pan.pan.value = side;
    const source = new AudioBufferSourceNode(this.mixer.context, { buffer, playbackRate: rate });
    source.connect(voice.gain);
    source.onended = () => {
      source.disconnect();
      if (voice.source === source) voice.source = null;
    };
    voice.source = source;
    source.start();
  }
}

/** All short sounds, made once. */
export class Library {
  private readonly buffers = new Map<CueName, AudioBuffer>();

  constructor(studio: Pick<Studio, 'order'>, names: readonly CueName[]) {
    for (const name of names) void studio.order({ kind: 'cue', name }).then(buffer => this.buffers.set(name, buffer));
  }

  get(name: CueName): AudioBuffer | undefined {
    return this.buffers.get(name);
  }
}
