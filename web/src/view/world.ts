import type * as THREE from 'three';
import type { BlockKind, ObstacleColors } from './obstacles';

/** Light and air of a world. */
export interface Weather {
  readonly skyTop: string;
  readonly skyLow: string;
  readonly fog: string;
  readonly fogFrom: number;
  readonly fogTo: number;
  readonly sun: string;
  readonly sunStrength: number;
  /** Where the sun stands, seen from the runner. */
  readonly sunFrom: readonly [number, number, number];
  readonly skyLight: string;
  readonly groundLight: string;
  readonly ambient: number;
  /** Where the sky glows around a low sun: a direction from the runner. */
  readonly glow?: { readonly color: string; readonly from: readonly [number, number, number]; readonly strength: number };
}

/** Everything around the course. It never touches the rules: scenery has no hitboxes. */
export interface World {
  readonly root: THREE.Object3D;
  readonly weather: Weather;
  readonly obstacles: ObstacleColors;
  /** What fills a lane here. */
  readonly blocks: readonly BlockKind[];
  readonly dust: string;
  readonly flecks?: string | null;
  /** Metres from the start to the place that is shown behind the menus. */
  readonly vista: number;
  /** The same for the picture on its card. */
  readonly portrait: number;
  /** Shows the surroundings after so many metres. */
  update(metres: number, time: number): void;
  /** Leaves out a part of the small things on slow computers. One shows everything. */
  setDetail?(share: number): void;
  dispose(): void;
}
