import { Hazard, RULES, speedAt } from './rules';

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

  constructor(readonly seed: number) {
    let mm: number = RULES.firstRowMm;
    let guide: number = RULES.startLane;
    let actions = 0;
    for (let index = 0; mm < RULES.courseLengthMm; index++) {
      const random = new RowRandom(seed, index);
      const gap = RULES.minRowTicks + random.next(RULES.rowTicksSpread);
      const next = inside(guide + random.next(3) - 1);
      const roll = random.next(100);
      let action: Hazard = roll < 45 ? Hazard.None : roll < 75 ? Hazard.Low : Hazard.High;
      if (index < RULES.introRows || actions >= RULES.maxConsecutiveActions) action = Hazard.None;
      actions = action === Hazard.None ? 0 : actions + 1;
      if (index > 0) {
        const from = mm;
        mm += speedAt(mm) * gap;
        this.addCoins(from, mm, guide, next, 4 + random.next(3));
      }
      guide = next;
      this.addRow(random, mm, guide, action);
    }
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

  private addRow(random: RowRandom, mm: number, guide: number, action: Hazard): void {
    const hazards: Hazard[] = [];
    for (let lane = 0; lane < RULES.laneCount; lane++) {
      if (lane === guide) {
        hazards.push(action);
        continue;
      }
      const roll = random.next(100);
      hazards.push(roll < 50 ? Hazard.Block : roll < 65 ? Hazard.Low : roll < 80 ? Hazard.High : Hazard.None);
    }
    this.rows.push({ mm, guide, hazards });
    if (action === Hazard.Low) this.coins.push({ mm, lane: guide, airborne: true });
  }

  private addCoins(from: number, to: number, fromLane: number, toLane: number, count: number): void {
    const margin = speedAt(to) * RULES.coinMarginTicks;
    const start = from + margin;
    const length = to - margin - start;
    for (let i = 0; i < count; i++) {
      const lane = i < Math.trunc(count / 2) ? fromLane : toLane;
      this.coins.push({ mm: start + Math.trunc((length * i) / (count - 1)), lane, airborne: false });
    }
  }
}
