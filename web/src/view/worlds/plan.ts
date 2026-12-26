import type * as THREE from 'three';
import type { BlockKind, ObstacleColors } from '../obstacles';
import type { Weather } from '../world';

export const WORLD_IDS = ['sawah', 'kampung', 'metro', 'heritage', 'coast', 'borneo', 'penang', 'river'] as const;
export type WorldId = (typeof WORLD_IDS)[number];

/** A thing beside the track. Its wind is the one of the material. */
export interface Prop {
  readonly shape: () => THREE.BufferGeometry;
  readonly sway?: number;
  readonly hasShadow?: boolean;
  /** Low picture quality shows only a part of them. */
  readonly isDense?: boolean;
  /** Stands at the height of the track and not on the ground, like the sides of a bridge. */
  readonly isLevel?: boolean;
  /** Lies on the water, and so many metres deep in it. */
  readonly floats?: number;
  /** Parts that shine by themselves, like windows at dusk. */
  readonly lights?: () => THREE.BufferGeometry;
  /** The lights move along the prop: metres in a second, and after how many metres they repeat. */
  readonly traffic?: readonly [speed: number, every: number];
}

/** A point of the ground beside the track: metres from the middle of the track, height, colour. */
export type GroundPoint = readonly [out: number, height: number, color: string];

export interface Spot {
  readonly prop: string;
  readonly x: number;
  /** Metres from the start of the segment. */
  readonly along: number;
  readonly turn: number;
  readonly size: number;
}

/** A stretch of the way with a look of its own. */
export interface SegmentPlan {
  readonly name: string;
  readonly length: number;
  /** From the edge of the track outwards. Every profile has the same number of points. */
  readonly left: readonly GroundPoint[];
  readonly right: readonly GroundPoint[];
  readonly place: (put: Placer) => void;
}

/** Puts props beside the track. Side -1 is left and 1 is right. */
export interface Placer {
  readonly length: number;
  one(prop: string, x: number, along: number, turn?: number, size?: number): void;
  /** One after the other at the same distance from the track. */
  row(prop: string, x: number, every: number, options?: { from?: number; to?: number; turn?: number; size?: number; wobble?: number }): void;
  /** Planted in rows over an area on one side. */
  plot(prop: string, side: -1 | 1, near: number, far: number, between: readonly [out: number, along: number], options?: { from?: number; to?: number; size?: number }): void;
  /** Scattered over an area on one side. */
  field(prop: string, side: -1 | 1, near: number, far: number, count: number, options?: { from?: number; to?: number; size?: number; spread?: number }): void;
}

export interface TrackLook {
  readonly base: string;
  /** The middle lane is a little different, so that three lanes are seen even without lines. */
  readonly middle: string;
  readonly line: string;
  readonly edge: string;
  readonly pattern: 'earth' | 'planks' | 'pavers' | 'asphalt';
}

export interface WorldPlan {
  readonly id: WorldId;
  readonly weather: Weather;
  readonly obstacles: ObstacleColors;
  readonly blocks: readonly BlockKind[];
  readonly dust: string;
  /** What the shoes throw up where plants grow beside the track. */
  readonly flecks?: string;
  /** Metres from the start to the best view behind the menus, where the runner stands in front of the right side. */
  readonly vista: number;
  /** The same for the picture on the card of the world, which looks straight ahead. */
  readonly portrait: number;
  readonly track: TrackLook;
  /** Metres below the track. */
  readonly water: { readonly level: number; readonly deep: string; readonly shine: string } | null;
  readonly props: Readonly<Record<string, Prop>>;
  /** The ground at both ends of every segment, so that any two fit together. */
  readonly seam: Pick<SegmentPlan, 'left' | 'right'>;
  /** The first is where a run begins and the second is the view that opens up. */
  readonly segments: readonly SegmentPlan[];
  /** Far shapes that never come closer. */
  readonly horizon: () => THREE.BufferGeometry;
  readonly clouds: { readonly color: string; readonly count: number };
  /** Banks of mist that lie between the hills. */
  readonly mist?: { readonly color: string; readonly count: number };
}
