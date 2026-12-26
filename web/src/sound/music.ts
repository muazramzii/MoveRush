import { secondsOfBar, type Fullness } from './score';
import { SONGS, type SongId } from './songs';
import type { Studio } from './studio';

interface Stream {
  readonly song: SongId;
  readonly out: GainNode;
  readonly playing: Set<AudioBufferSourceNode>;
  level: number;
  /** The bar that comes next, and when, on the clock of the sound card. */
  bar: number;
  at: number;
  isWaiting: boolean;
}

/** Seconds before a bar begins when it is ordered. Later would be risky, earlier makes the music slow to answer. */
const LEAD = 0.8;
/** A bar cannot begin in the past. */
const SOON = 0.02;

/** Plays one song at a time, bar after bar. Louder and fuller parts only ever begin with a new bar. */
export class Music {
  fullness: Fullness = 1;
  private stream: Stream | null = null;
  private ready: { key: string; bar: Promise<AudioBuffer> } | null = null;

  constructor(
    private readonly context: BaseAudioContext,
    private readonly out: AudioNode,
    private readonly studio: Pick<Studio, 'order'>
  ) {}

  get song(): SongId | null {
    return this.stream?.song ?? null;
  }

  /** Has the first bar made, so that the song can begin at once. */
  prepare(song: SongId, bar: number, fullness: Fullness): void {
    const key = `${song} ${bar} ${fullness}`;
    if (this.ready?.key !== key) this.ready = { key, bar: this.studio.order({ kind: 'bar', song, bar, fullness }) };
  }

  /** Begins a song and lets the one before it fade away. */
  play(song: SongId, level: number, fade: number, bar = 0): void {
    this.stop(fade);
    const out = new GainNode(this.context, { gain: 0 });
    out.connect(this.out);
    this.stream = { song, out, level: 0, bar, at: this.context.currentTime + SOON, playing: new Set(), isWaiting: false };
    this.setLevel(level, fade);
    this.update();
  }

  setLevel(level: number, fade: number): void {
    const { stream } = this;
    if (stream?.level === level || !stream) return;
    stream.level = level;
    stream.out.gain.setTargetAtTime(level, this.context.currentTime, fade / 3);
  }

  /** Returns the bar with which the song would go on. */
  stop(fade: number): number {
    const { stream, context } = this;
    if (!stream) return 0;
    this.stream = null;
    const end = context.currentTime + fade;
    stream.out.gain.cancelScheduledValues(context.currentTime);
    stream.out.gain.setTargetAtTime(0, context.currentTime, fade / 4);
    for (const source of stream.playing) source.stop(end);
    if (stream.playing.size === 0) stream.out.disconnect();
    return stream.bar;
  }

  /** Call it for every drawn picture. */
  update(): void {
    const { stream, context, fullness } = this;
    if (!stream || stream.isWaiting) return;
    const { song, bar } = stream;
    if (stream.at - context.currentTime > LEAD) return;
    stream.isWaiting = true;
    this.prepare(song, bar, fullness);
    const { ready } = this;
    this.ready = null;
    void ready!.bar.then(buffer => {
      stream.isWaiting = false;
      if (this.stream === stream) this.schedule(stream, buffer);
    });
  }

  private schedule(stream: Stream, buffer: AudioBuffer): void {
    const source = new AudioBufferSourceNode(this.context, { buffer });
    source.connect(stream.out);
    stream.playing.add(source);
    source.onended = () => {
      stream.playing.delete(source);
      source.disconnect();
      if (this.stream !== stream && stream.playing.size === 0) stream.out.disconnect();
    };
    // After a hold-up the song goes on later instead of tumbling over itself.
    const at = Math.max(stream.at, this.context.currentTime + SOON);
    source.start(at);
    stream.at = at + secondsOfBar(SONGS[stream.song]);
    stream.bar++;
  }
}
