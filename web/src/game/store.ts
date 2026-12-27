import type { JumpStyle, LaneStyle, Sensitivity } from '../motion/settings';
import { OPEN_MODES, type Mode, type OpenMode } from '../sim/modes';
import { LOUDEST, type Volumes } from '../sound/mixer';
import type { Language } from '../ui/strings';
import type { Quality } from '../view/stage';
import { HEADWEAR, OUTFIT_IDS, RUNNER_IDS, SKIN_IDS, type LookChoice } from '../view/characters/cast';
import { WORLD_IDS, type WorldId } from '../view/worlds/plan';
import { isEarned, missingStamps, outfitAt, type Reward } from './stamps';

export interface Choices extends Volumes {
  master: number;
  music: number;
  effects: number;
  ambience: number;
  isMuted: boolean;
  language: Language;
  world: WorldId;
  mode: OpenMode;
  runner: LookChoice['runner'];
  skin: LookChoice['skin'];
  headwear: LookChoice['headwear'];
  outfit: LookChoice['outfit'];
  sensitivity: Sensitivity;
  jump: JumpStyle;
  /** Was called `lanes` while leaning was the usual way, so that everybody gets the lines once. */
  steering: LaneStyle;
  isAlwaysRunning: boolean;
  isMirrored: boolean;
  camera: string;
  quality: Quality | 'auto';
  isCalm: boolean;
  showsCamera: boolean;
  hasDiagnostics: boolean;
  /** Whether the camera was set up here before. The place and the movements are explained only once. */
  hasSetUp: boolean;
}

export interface Best {
  coins: number;
  score: number;
}

export interface Finish extends Reward {
  /** The best run in this way to play, over all worlds. */
  readonly isRecord: boolean;
}

export const NOTHING: Finish = { isRecord: false, stamp: null, outfit: null };

const CHOICES = 'moverush.choices.1';
/** What can be chosen. Anything else in the storage is from another version or another hand. */
const OFFERED: Partial<Record<keyof Choices, readonly string[]>> = {
  language: ['ms', 'en'],
  world: WORLD_IDS,
  mode: OPEN_MODES,
  runner: RUNNER_IDS,
  skin: ['own', ...SKIN_IDS],
  headwear: ['own', ...HEADWEAR],
  outfit: ['own', ...OUTFIT_IDS],
  sensitivity: ['gentle', 'normal', 'firm'],
  jump: ['hop', 'hands'],
  steering: ['position', 'lean'],
  quality: ['auto', 'low', 'medium', 'high']
};
/** The best of all runs from the time when every run took two minutes. */
const BEST_BEFORE = 'moverush.best.1';
const BEST = 'moverush.records.1';
const BEST_IN = 'moverush.worlds.1';

/** Keeps the settings and the own record in this browser. Neither poses nor measurements are stored. */
export class Store {
  readonly choices: Choices;

  constructor(private readonly storage: Storage | null) {
    const prefersCalm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.choices = {
      language: 'ms',
      world: 'sawah',
      mode: 'quick',
      runner: 'ari',
      skin: 'own',
      headwear: 'own',
      outfit: 'own',
      sensitivity: 'normal',
      jump: 'hop',
      steering: 'position',
      master: 8,
      music: 7,
      effects: 8,
      ambience: 6,
      isMuted: false,
      isAlwaysRunning: true,
      isMirrored: false,
      camera: '',
      quality: 'auto',
      isCalm: prefersCalm,
      showsCamera: true,
      hasDiagnostics: false,
      hasSetUp: false
    };
    this.takeOver(this.read(CHOICES) as Record<string, unknown>);
    const { outfit } = this.choices;
    if (outfit !== 'own' && missingStamps(outfit, this.stamps.length) > 0) this.choices.outfit = 'own';
  }

  save(): void {
    this.write(CHOICES, this.choices);
  }

  /** Keeps what a run has earned. Training leaves no trace. */
  finish(coins: number, score: number, world: WorldId, mode: Mode): Finish {
    if (mode === 'training') return NOTHING;
    const run = { coins, score };
    const before = this.stamps.length;
    if (isBetter(run, this.bestIn(world))) this.write(BEST_IN, { ...this.read(BEST_IN), [world]: run });
    const stamps = this.stamps.length;
    const reward: Reward = stamps > before ? { stamp: world, outfit: outfitAt(stamps) } : { stamp: null, outfit: null };
    const kind = kindOf(mode);
    if (!isBetter(run, this.best(kind))) return { isRecord: false, ...reward };
    this.write(BEST, { ...this.read(BEST), [kind]: run });
    return { isRecord: coins > 0, ...reward };
  }

  /** The worlds with a stamp. It follows from the best run there, so runs from before count as well. */
  get stamps(): WorldId[] {
    const best = this.read(BEST_IN) as Partial<Record<WorldId, unknown>>;
    return WORLD_IDS.filter(world => isEarned(toBest(best[world])?.coins ?? 0));
  }

  best(mode: OpenMode): Best | null {
    const own = toBest((this.read(BEST) as Partial<Record<OpenMode, unknown>>)[mode]);
    return own ?? (mode === 'timed120' ? toBest(this.read(BEST_BEFORE)) : null);
  }

  bestIn(world: WorldId): Best | null {
    return toBest((this.read(BEST_IN) as Partial<Record<WorldId, unknown>>)[world]);
  }

  private takeOver(stored: Record<string, unknown>): void {
    const { choices } = this;
    for (const name of Object.keys(choices) as (keyof Choices)[]) {
      const value = stored[name];
      const isKnown = typeof value === 'number' ? isVolume(value) : (OFFERED[name]?.includes(value as string) ?? true);
      if (typeof value === typeof choices[name] && isKnown) Object.assign(choices, { [name]: value });
    }
  }

  private read(key: string): object {
    try {
      const value: unknown = JSON.parse(this.storage?.getItem(key) ?? '{}');
      return typeof value === 'object' && value !== null ? value : {};
    } catch {
      return {};
    }
  }

  private write(key: string, value: object): void {
    try {
      this.storage?.setItem(key, JSON.stringify(value));
    } catch {
      // A full or locked store loses the settings, not the game.
    }
  }
}

/** A run of the challenge has the rules of two minutes. */
const kindOf = (mode: Exclude<Mode, 'training'>): OpenMode => (mode === 'ranked' ? 'timed120' : mode);

const isVolume = (value: number) => Number.isInteger(value) && value >= 0 && value <= LOUDEST;

const isBetter = (run: Best, best: Best | null) => !best || run.coins > best.coins || (run.coins === best.coins && run.score > best.score);

function toBest(stored: unknown): Best | null {
  const { coins, score } = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<Best>;
  return typeof coins === 'number' && typeof score === 'number' ? { coins, score } : null;
}

/** Reading the storage itself fails when the player has blocked it. */
export function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
