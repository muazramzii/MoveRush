/** One Euro filter: calm while a value rests, without delay while it moves quickly. */
export class OneEuroFilter {
  value = 0;
  speed = 0;
  private hasStarted = false;

  constructor(
    private readonly restCutoff: number,
    private readonly speedCutoff: number
  ) {}

  reset(): void {
    this.hasStarted = false;
    this.value = 0;
    this.speed = 0;
  }

  add(measured: number, seconds: number): number {
    if (!this.hasStarted || seconds <= 0) {
      this.hasStarted = true;
      this.value = measured;
      this.speed = 0;
      return measured;
    }
    this.speed += weight(this.restCutoff, seconds) * ((measured - this.value) / seconds - this.speed);
    this.value += weight(this.restCutoff + this.speedCutoff * Math.abs(this.speed), seconds) * (measured - this.value);
    return this.value;
  }
}

function weight(cutoff: number, seconds: number): number {
  const ratio = 2 * Math.PI * cutoff * seconds;
  return ratio / (ratio + 1);
}
