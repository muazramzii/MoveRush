import type { JumpStyle, LaneStyle, Sensitivity } from '../motion/settings';
import type { Language } from '../ui/strings';
import type { Quality } from '../view/stage';
import { WORLD_IDS, type WorldId } from '../view/worlds/plan';

export interface Choices {
  language: Language;
  world: WorldId;
  sensitivity: Sensitivity;
  jump: JumpStyle;
  lanes: LaneStyle;
  isAlwaysRunning: boolean;
  isMirrored: boolean;
  camera: string;
  quality: Quality | 'auto';
  isCalm: boolean;
  hasPreview: boolean;
  hasDiagnostics: boolean;
}

export interface Best {
  coins: number;
  score: number;
}

const CHOICES = 'moverush.choices.1';
/** What can be chosen. Anything else in the storage is from another version or another hand. */
const OFFERED: Partial<Record<keyof Choices, readonly string[]>> = {
  language: ['ms', 'en'],
  world: WORLD_IDS,
  sensitivity: ['gentle', 'normal', 'firm'],
  jump: ['hop', 'hands'],
  lanes: ['lean', 'position'],
  quality: ['auto', 'low', 'medium', 'high']
};
const BEST = 'moverush.best.1';

/** Keeps the settings and the own record in this browser. Neither poses nor measurements are stored. */
export class Store {
  readonly choices: Choices;

  constructor(private readonly storage: Storage | null) {
    const prefersCalm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.choices = {
      language: 'ms',
      world: 'sawah',
      sensitivity: 'normal',
      jump: 'hop',
      lanes: 'lean',
      isAlwaysRunning: true,
      isMirrored: false,
      camera: '',
      quality: 'auto',
      isCalm: prefersCalm,
      hasPreview: false,
      hasDiagnostics: false
    };
    this.takeOver(this.read(CHOICES) as Record<string, unknown>);
  }

  save(): void {
    this.write(CHOICES, this.choices);
  }

  /** Returns true for a new record. */
  finish(coins: number, score: number): boolean {
    const best = this.best;
    if (best && (coins < best.coins || (coins === best.coins && score <= best.score))) return false;
    this.write(BEST, { coins, score });
    return coins > 0;
  }

  get best(): Best | null {
    const { coins, score } = this.read(BEST) as Partial<Best>;
    return typeof coins === 'number' && typeof score === 'number' ? { coins, score } : null;
  }

  private takeOver(stored: Record<string, unknown>): void {
    const { choices } = this;
    for (const name of Object.keys(choices) as (keyof Choices)[]) {
      const value = stored[name];
      const isKnown = OFFERED[name]?.includes(value as string) ?? true;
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

/** Reading the storage itself fails when the player has blocked it. */
export function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
