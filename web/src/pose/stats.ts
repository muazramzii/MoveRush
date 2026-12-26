/** The last measurements of one kind, for the diagnostics and the benchmark. */
export class Measurements {
  private readonly values: number[] = [];

  constructor(private readonly size = 300) {}

  add(value: number): void {
    this.values.push(value);
    if (this.values.length > this.size) this.values.shift();
  }

  clear(): void {
    this.values.length = 0;
  }

  get count(): number {
    return this.values.length;
  }

  /** The value that the given share of the measurements does not exceed. */
  quantile(share: number): number {
    if (this.values.length === 0) return 0;
    const sorted = [...this.values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]!;
  }
}

/** How often something happens, over the last two seconds. */
export class Rate {
  private times: number[] = [];

  add(time: number): void {
    this.times.push(time);
  }

  perSecond(now: number): number {
    this.times = this.times.filter(time => now - time < 2);
    return this.times.length / 2;
  }
}
