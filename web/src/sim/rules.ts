/** Ruleset 2 of Coin Sprint. The same whole numbers as in C# and on the server (COIN_SPRINT_RULES.md). */
export const RULES = {
  version: 2,
  tickRate: 50,
  durationTicks: 6000,
  laneCount: 3,
  startLane: 1,
  laneChangeTicks: 8,
  jumpTicks: 36,
  firstRowMm: 20_000,
  courseLengthMm: 720_000,
  minRowTicks: 75,
  rowTicksSpread: 26,
  introRows: 4,
  maxConsecutiveActions: 2,
  coinMarginTicks: 20,
  gateHalfDepthMm: 300,
  blockHalfDepthMm: 1500
} as const;

/** Millimetres for each tick at a place on the course. */
export function speedAt(distanceMm: number): number {
  if (distanceMm < 150_000) return 100;
  if (distanceMm < 300_000) return 110;
  return distanceMm < 450_000 ? 120 : 130;
}

/** Everything a player can tell a run. */
export const Command = {
  Left: 1,
  Right: 2,
  Jump: 3,
  Duck: 4,
  PaceStart: 5,
  PaceStop: 6,
  DuckEnd: 7
} as const;
export type Command = (typeof Command)[keyof typeof Command];

export const Hazard = { None: 0, Block: 1, Low: 2, High: 3 } as const;
export type Hazard = (typeof Hazard)[keyof typeof Hazard];
