import { Hazard, RULES, speedAt } from './rules';

/** The ways to play. Only `ranked` runs are handed in, and training is never counted. */
export const MODES = ['quick', 'timed60', 'timed120', 'training', 'ranked'] as const;
export type Mode = (typeof MODES)[number];
/** The ways to play that can be chosen for a run of one's own. */
export const OPEN_MODES = ['quick', 'timed60', 'timed120'] as const satisfies readonly Mode[];
export type OpenMode = (typeof OPEN_MODES)[number];

/** How crowded a part of the course is. Chances are out of a hundred. */
export interface Density {
  /** Ticks from one row to the next: at least `gap`, and less than `spread` more. */
  readonly gap: number;
  readonly spread: number;
  /** Chance that the route needs no jump and no duck. */
  readonly free: number;
  readonly low: number;
  /** Rows in succession that may ask for a jump or a duck. */
  readonly streak: number;
  /** Chances of what stands beside the route. */
  readonly sides: { readonly block: number; readonly low: number; readonly high: number };
}

/** A row that is written down instead of drawn at random. */
export interface Lesson {
  /** Where the route goes. `any` is a side that exists. */
  readonly step: -1 | 0 | 1 | 'any';
  readonly ahead: Hazard;
  /** First the lane that the route comes from, or the left one, and then the other. */
  readonly sides: readonly [Hazard, Hazard];
  readonly coins?: number;
}

/** What differs between the ways to play. The runner moves by the same rules in all of them. */
export interface RuleSet {
  readonly mode: Mode;
  /** The run ends after so many ticks, or never by itself. */
  readonly ticks: number;
  /** The course ends here, or grows with the runner. */
  readonly lengthMm: number;
  readonly firstRowMm: number;
  /** The first rows. When there is nothing after them, the run ends with the last one. */
  readonly lessons: readonly Lesson[];
  readonly hasMoreRows: boolean;
  /** A hit costs time and brings the lesson back, instead of ending the run. */
  readonly forgives: boolean;
  /** The runner slows down while the camera cannot keep up. */
  readonly adapts: boolean;
  readonly speedAt: (mm: number) => number;
  readonly densityAt: (row: number) => Density;
  /** Every so many rows there are only coins. */
  readonly feastEvery: number;
}

const FULL: Density = {
  gap: RULES.minRowTicks,
  spread: RULES.rowTicksSpread,
  free: 45,
  low: 30,
  streak: RULES.maxConsecutiveActions,
  sides: { block: 50, low: 15, high: 15 }
};

/** The rules of the weekly challenge, which the server and the C# game count with as well. */
const RANKED: RuleSet = {
  mode: 'ranked',
  ticks: RULES.durationTicks,
  lengthMm: RULES.courseLengthMm,
  firstRowMm: RULES.firstRowMm,
  lessons: [],
  hasMoreRows: true,
  forgives: false,
  adapts: false,
  speedAt,
  densityAt: row => (row < RULES.introRows ? { ...FULL, free: 100 } : FULL),
  feastEvery: Infinity
};

const { None, Block, Low, High } = Hazard;

/** Every kind of obstacle is first seen beside the route, then on it with a way around, and only then in a mixture. */
const FIRST_STEPS: readonly Lesson[] = [
  { step: 0, ahead: None, sides: [Block, None] },
  { step: 'any', ahead: None, sides: [Block, None] },
  { step: 'any', ahead: None, sides: [Block, Block] },
  { step: 0, ahead: None, sides: [Low, Block] },
  { step: 0, ahead: Low, sides: [None, None] },
  { step: 'any', ahead: None, sides: [Block, Low] },
  { step: 0, ahead: None, sides: [High, Block] },
  { step: 0, ahead: High, sides: [None, None] },
  { step: 'any', ahead: None, sides: [Block, High] }
];

/** An endless run goes from this speed towards the other, and is half way there after `half`. */
const PACE = { from: 100, to: 160, half: 600_000 };
/** Rows after the first steps until the course is as crowded as in the challenge. */
const RAMP_ROWS = 36;

const between = (from: number, to: number, share: number) => Math.round(from + (to - from) * share);

function growing(row: number): Density {
  const share = Math.min((row - FIRST_STEPS.length) / RAMP_ROWS, 1);
  if (share < 0) return { ...FULL, gap: 100, spread: 10 };
  return {
    gap: between(96, FULL.gap, share),
    spread: FULL.spread,
    free: between(70, FULL.free, share),
    low: between(15, FULL.low, share),
    streak: share < 0.4 ? 1 : FULL.streak,
    sides: { block: between(40, 50, share), low: between(8, 15, share), high: between(8, 15, share) }
  };
}

const go = (step: -1 | 1): Lesson => ({ step, ahead: None, sides: [Block, Block] });
const JUMP: Lesson = { step: 0, ahead: Low, sides: [Low, Low] };
const DUCK: Lesson = { step: 0, ahead: High, sides: [High, High] };

export const RULE_SETS: Readonly<Record<Mode, RuleSet>> = {
  ranked: RANKED,
  timed120: { ...RANKED, mode: 'timed120' },
  timed60: { ...RANKED, mode: 'timed60', ticks: RULES.durationTicks / 2 },
  quick: {
    ...RANKED,
    mode: 'quick',
    ticks: Infinity,
    lengthMm: Infinity,
    lessons: FIRST_STEPS,
    adapts: true,
    speedAt: mm => PACE.from + Math.trunc(((PACE.to - PACE.from) * mm) / (mm + PACE.half)),
    densityAt: growing,
    feastEvery: 16
  },
  training: {
    ...RANKED,
    mode: 'training',
    ticks: Infinity,
    lengthMm: Infinity,
    firstRowMm: 18_000,
    lessons: [go(-1), go(1), go(1), go(-1), JUMP, JUMP, DUCK, DUCK, go(-1), JUMP, go(1), DUCK],
    hasMoreRows: false,
    forgives: true,
    speedAt: () => 70,
    densityAt: () => ({ ...FULL, gap: 140, spread: 1 })
  }
};
