import { randomFrom } from '../random';

export interface Stretch {
  /** Which segment of the plan. */
  readonly segment: number;
  /** Metres from the start of the run. */
  readonly start: number;
  readonly end: number;
}

/** So many segments pass before one may come again. More can never be in sight at once. */
export const APART = 3;

/** The endless order of a world's segments. It opens as planned and then changes, the same way for the same seed. */
export class Route {
  private readonly stretches: Stretch[] = [];
  private readonly used: number[];
  private readonly next: () => number;

  constructor(
    private readonly lengths: readonly number[],
    seed: number
  ) {
    if (lengths.length <= APART) throw new Error('A world needs more segments than can be in sight');
    this.used = lengths.map(() => 0);
    this.next = randomFrom(seed);
  }

  /** The segments between two places, in their order. */
  within(from: number, to: number): Stretch[] {
    while ((this.stretches.at(-1)?.end ?? 0) < to) this.add();
    return this.stretches.filter(({ start, end }) => end > from && start < to);
  }

  private add(): void {
    const count = this.stretches.length;
    const segment = count < 2 ? count : this.choose();
    const start = this.stretches.at(-1)?.end ?? 0;
    this.used[segment]!++;
    this.stretches.push({ segment, start, end: start + this.lengths[segment]! });
  }

  /** One of those that were seen least, but none that is still in sight. */
  private choose(): number {
    const recent = new Set(this.stretches.slice(-APART).map(({ segment }) => segment));
    const free = this.lengths.map((_, segment) => segment).filter(segment => !recent.has(segment));
    const least = Math.min(...free.map(segment => this.used[segment]!));
    const best = free.filter(segment => this.used[segment] === least);
    return best[Math.floor(this.next() * best.length)]!;
  }
}
