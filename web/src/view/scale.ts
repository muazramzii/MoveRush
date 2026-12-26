import { RULES } from '../sim/rules';

/** Metres in the picture for a millimetre of the course. A little more than real, because it feels faster. */
export const METRES = 0.0018;
export const LANE_WIDTH = 2.2;
/** How far ahead things appear, and how far behind the runner they go. */
export const AHEAD = 120;
export const BEHIND = 9;

export const laneX = (lane: number) => (lane - (RULES.laneCount - 1) / 2) * LANE_WIDTH;
