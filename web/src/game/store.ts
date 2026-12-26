import type { JumpStyle, LaneStyle, Sensitivity } from '../motion/settings';
import type { Language } from '../ui/strings';
import type { Quality } from '../view/stage';

export interface Choices {
  language: Language;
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
const BEST = 'moverush.best.1';

/** Keeps the settings and the own record in this browser. Neither poses nor measurements are stored. */
export class Store {
  readonly choices: Choices;

  constructor(private readonly storage: Storage | null) {
    const prefersCalm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.choices = {
      language: 'ms',
      sensitivity: 'normal',
      jump: 'hop',
      lanes: 'lean',
      isAlwaysRunning: true,
      isMirrored: false,
      camera: '',
      quality: 'auto',
      isCalm: prefersCalm,
      hasPreview: false,
      hasDiagnostics: false,
      ...this.read(CHOICES)
    };
    if (!['ms', 'en'].includes(this.choices.language)) this.choices.language = 'ms';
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
