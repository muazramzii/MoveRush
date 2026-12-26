import { RULE_SETS, type Density, type Lesson, type RuleSet } from './modes';
import { Hazard, RULES } from './rules';

export interface Row {
  readonly mm: number;
  /** Lane of the route that can always be run. */
  readonly guide: number;
  readonly hazards: readonly Hazard[];
}

export interface Coin {
  readonly mm: number;
  readonly lane: number;
  /** Only a runner in the air reaches it. */
  readonly airborne: boolean;
}

const WORD = (1n << 64n) - 1n;
/** An endless course is ready this far ahead of the runner. It is more than anybody can see. */
const READY_MM = 200_000;
/** The way after the last row of a course that ends. */
const RUN_OUT_MM = 9_000;
const FEAST: Lesson = { step: 0, ahead: Hazard.None, sides: [Hazard.None, Hazard.None], coins: 12 };

/** SplitMix64 with a stream of its own for each row, so that every language draws the same numbers. */
class RowRandom {
  private state: bigint;

  constructor(seed: number, stream: number) {
    this.state = (BigInt(seed) * 0xd1342543de82ef95n + BigInt(stream) * 0xaf251af3b0f025b5n) & WORD;
  }

  next(bound: number): number {
    this.state = (this.state + 0x9e3779b97f4a7c15n) & WORD;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & WORD;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & WORD;
    z ^= z >> 31n;
    return Number(((z >> 32n) * BigInt(bound)) >> 32n);
  }
}

const inside = (lane: number) => Math.min(Math.max(lane, 0), RULES.laneCount - 1);

/** The obstacles and coins of a seed. */
export class Course {
  readonly rows: Row[] = [];
  readonly coins: Coin[] = [];
  private readonly lessons: Lesson[];
  private guide: number = RULES.startLane;
  private actions = 0;

  constructor(
    readonly seed: number,
    readonly rules: RuleSet = RULE_SETS.ranked
  ) {
    this.lessons = [...rules.lessons];
    this.extendFrom(0);
  }

  /** Where the run is over, for a course that ends with its last row. */
  get endMm(): number {
    return this.rules.hasMoreRows ? Infinity : this.lastMm + RUN_OUT_MM;
  }

  /** Adds what the runner is about to see. Rows that exist never change. */
  extendFrom(mm: number): void {
    const { rows, rules, lessons } = this;
    // A course with a length is there from the beginning, so that it can be compared.
    const end = rules.lengthMm < Infinity ? rules.lengthMm : mm + READY_MM;
    while (this.lastMm < end) {
      if (!rules.hasMoreRows && rows.length >= lessons.length) return;
      this.addRow();
    }
  }

  /** Puts a movement that went wrong at the end once more. A second time would keep somebody here for ever. */
  repeat(row: Row): void {
    if (this.rows.indexOf(row) >= this.rules.lessons.length) return;
    const ahead = row.hazards[row.guide]!;
    const side = ahead === Hazard.None ? Hazard.Block : ahead;
    this.lessons.push({ step: ahead === Hazard.None ? 'any' : 0, ahead, sides: [side, side] });
    this.addRow();
  }

  /** FNV-1a over everything. The stored runs hold all languages to the same value. */
  digest(): bigint {
    let hash = 14695981039346656037n;
    const mix = (value: number) => {
      hash = ((hash ^ BigInt(value)) * 1099511628211n) & WORD;
    };
    for (const row of this.rows) {
      mix(row.mm);
      row.hazards.forEach(mix);
    }
    for (const coin of this.coins) {
      mix(coin.mm);
      mix(coin.lane * 2 + (coin.airborne ? 1 : 0));
    }
    return hash;
  }

  private get lastMm(): number {
    return this.rows.at(-1)?.mm ?? 0;
  }

  /** The order of the draws is part of the rules. */
  private addRow(): void {
    const { rows, rules, seed, guide } = this;
    const index = rows.length;
    const random = new RowRandom(seed, index);
    const density = rules.densityAt(index);
    const lesson = this.lessons[index] ?? (index % rules.feastEvery === rules.feastEvery - 1 ? FEAST : null);
    const gap = density.gap + random.next(density.spread);
    const turn = random.next(3) - 1;
    const roll = random.next(100);
    const next = lesson ? stepFrom(guide, lesson.step, roll) : inside(guide + turn);
    const action = lesson?.ahead ?? this.actionOf(roll, density);
    this.actions = action === Hazard.None ? 0 : this.actions + 1;
    let mm = rules.firstRowMm;
    if (index > 0) {
      const from = this.lastMm;
      mm = from + rules.speedAt(from) * gap;
      const few = 4 + random.next(3);
      this.addCoins(from, mm, guide, next, lesson?.coins ?? few);
    }
    const hazards = lesson ? hazardsOf(lesson, guide, next) : drawHazards(random, next, action, density);
    this.guide = next;
    rows.push({ mm, guide: next, hazards });
    if (action === Hazard.Low) this.coins.push({ mm, lane: next, airborne: true });
  }

  private actionOf(roll: number, { free, low, streak }: Density): Hazard {
    if (roll < free || this.actions >= streak) return Hazard.None;
    return roll < free + low ? Hazard.Low : Hazard.High;
  }

  private addCoins(from: number, to: number, fromLane: number, toLane: number, count: number): void {
    const margin = this.rules.speedAt(to) * RULES.coinMarginTicks;
    const start = from + margin;
    const length = to - margin - start;
    for (let i = 0; i < count; i++) {
      const lane = i < Math.trunc(count / 2) ? fromLane : toLane;
      this.coins.push({ mm: start + Math.trunc((length * i) / (count - 1)), lane, airborne: false });
    }
  }
}

function drawHazards(random: RowRandom, guide: number, action: Hazard, { sides }: Density): Hazard[] {
  const { block, low, high } = sides;
  return Array.from({ length: RULES.laneCount }, (_, lane) => {
    if (lane === guide) return action;
    const roll = random.next(100);
    if (roll < block) return Hazard.Block;
    if (roll < block + low) return Hazard.Low;
    return roll < block + low + high ? Hazard.High : Hazard.None;
  });
}

function stepFrom(lane: number, step: Lesson['step'], roll: number): number {
  if (step !== 'any') return inside(lane + step);
  if (lane !== RULES.startLane) return RULES.startLane;
  return roll < 50 ? 0 : RULES.laneCount - 1;
}

function hazardsOf({ ahead, sides }: Lesson, from: number, guide: number): Hazard[] {
  const [first, second] = sides;
  const near = from === guide ? (guide === 0 ? 1 : 0) : from;
  return Array.from({ length: RULES.laneCount }, (_, lane) => (lane === guide ? ahead : lane === near ? first : second));
}
