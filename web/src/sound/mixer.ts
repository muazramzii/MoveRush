export type Bus = 'music' | 'ambience' | 'effects' | 'ui';

/** What the player has set. Every volume goes from 0 to `LOUDEST`. */
export interface Volumes {
  readonly master: number;
  readonly music: number;
  readonly effects: number;
  readonly ambience: number;
  readonly isMuted: boolean;
}

export const LOUDEST = 10;
/** Loudness of each bus at full volume. The songs are mixed hotter than the single sounds. */
const TRIM: Record<Bus, number> = { music: 0.85, ambience: 0.42, effects: 1, ui: 0.5 };
/** Seconds in which a change is mostly done. Anything quicker clicks. */
const SMOOTH = 0.03;

/** The ear hears loudness in steps of the same ratio, so half way up is about a third of the strength. */
export const strengthOf = (volume: number) => (Math.min(Math.max(volume, 0), LOUDEST) / LOUDEST) ** 1.5;

/** One bus for each kind of sound, and one for all of them. */
export class Mixer {
  private readonly buses: Record<Bus, GainNode>;
  private readonly master: GainNode;
  /** Makes room for a sound that must be heard. */
  private readonly room: GainNode;

  constructor(readonly context: BaseAudioContext) {
    // Catches the rare moment when everything sounds at once.
    const limiter = new DynamicsCompressorNode(context, { threshold: -5, knee: 4, ratio: 16, attack: 0.002, release: 0.12 });
    this.master = new GainNode(context);
    this.master.connect(limiter).connect(context.destination);
    this.room = new GainNode(context);
    this.room.connect(this.master);
    const bus = (to: AudioNode) => {
      const node = new GainNode(context, { gain: 0 });
      node.connect(to);
      return node;
    };
    this.buses = { music: bus(this.room), ambience: bus(this.room), effects: bus(this.master), ui: bus(this.master) };
  }

  /** Where a sound of a kind has to go. */
  into(bus: Bus): AudioNode {
    return this.buses[bus];
  }

  set({ master, isMuted, music, effects, ambience }: Volumes): void {
    this.turn(this.master, isMuted ? 0 : strengthOf(master));
    const volumes: Record<Bus, number> = { music, ambience, effects, ui: effects };
    for (const name of Object.keys(TRIM) as Bus[]) this.turn(this.buses[name], TRIM[name] * strengthOf(volumes[name]));
  }

  /** Lowers music and ambience for a moment and brings them back. */
  makeRoom(share: number, seconds: number): void {
    const { gain } = this.room;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(share, now, SMOOTH);
    gain.setTargetAtTime(1, now + seconds, 0.25);
  }

  private turn({ gain }: GainNode, value: number): void {
    gain.setTargetAtTime(value, this.context.currentTime, SMOOTH);
  }
}
