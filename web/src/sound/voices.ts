import type { CueName } from './cues';
import type { Bus, Mixer } from './mixer';
import type { Studio } from './studio';

interface Manner {
  readonly gain?: number;
  /** Speed of the sound. Twice as fast is an octave higher. */
  readonly rate?: number;
  /** From -1 on the left to 1 on the right. */
  readonly side?: number;
}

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
    voice.gain.gain.value = gain;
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
