/** A value that follows another with weight: it starts late and swings past. */
export class Spring {
  value = 0;
  private speed = 0;

  constructor(
    private readonly strength: number,
    private readonly damping: number
  ) {}

  /** Gives a kick, in units per second. */
  push(speed: number): void {
    this.speed += speed;
  }

  follow(goal: number, seconds: number): void {
    // Short steps keep a stiff spring calm when a picture takes long.
    for (let left = Math.min(seconds, 0.1); left > 0; left -= 0.008) {
      const step = Math.min(left, 0.008);
      this.speed += ((goal - this.value) * this.strength - this.speed * this.damping) * step;
      this.value += this.speed * step;
    }
  }
}
