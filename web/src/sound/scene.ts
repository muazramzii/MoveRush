import type { Phase } from '../game/game';
import { speedAt } from '../sim/rules';
import type { WorldId } from '../view/worlds/plan';
import type { Fullness } from './score';
import type { SongId } from './songs';

export interface Moment {
  readonly phase: Phase;
  /** Seconds since the phase began. */
  readonly since: number;
  readonly screen: string;
  readonly world: WorldId;
  /** Millimetres that were run. */
  readonly mm: number;
}

/** What belongs to a moment of the game. */
export interface Scene {
  /** Nothing while the player has to listen or the world stands still. */
  readonly song: SongId | null;
  readonly fullness: Fullness;
  readonly level: number;
  /** Seconds in which the music before gives way. */
  readonly fade: number;
}

/** The end of a run is heard first, then the calm music begins. */
const CADENCE_SECONDS = 2.4;

const quiet = (fade: number): Scene => ({ song: null, fullness: 0, level: 0, fade });

/** The faster the runner, the fuller the music. It says nothing about the player's own pace. */
export function fullnessOf(mm: number): Fullness {
  const pace = speedAt(mm) / speedAt(0);
  if (pace < 1.1) return 1;
  return pace < 1.2 ? 2 : 3;
}

export function sceneOf({ phase, since, screen, world, mm }: Moment): Scene {
  const menu = (level: number): Scene => ({ song: 'home', fullness: 1, level, fade: 0.9 });
  const bed: Scene = { song: world, fullness: 0, level: 0.75, fade: 0.9 };
  switch (phase) {
    case 'idle':
      if (screen === 'worlds') return { song: world, fullness: 1, level: 0.6, fade: 0.7 };
      return screen === 'setup' ? bed : menu(0.8);
    case 'setup':
      return bed;
    case 'countdown':
      return quiet(0.5);
    case 'playing':
      return { song: world, fullness: fullnessOf(mm), level: 1, fade: 0.05 };
    case 'crashed':
      return quiet(0.08);
    case 'result':
      return since < CADENCE_SECONDS ? quiet(0.3) : menu(0.55);
    case 'paused':
    case 'lost':
      return quiet(0.4);
  }
}
