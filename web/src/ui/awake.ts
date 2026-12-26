/** Keeps the screen on while somebody plays with their body. Nobody touches the computer then. */
export class Awake {
  private lock: WakeLockSentinel | null = null;

  constructor(private readonly isWanted: () => boolean) {}

  /** The browser takes the lock away from a hidden page, so ask again when it is back. */
  async hold(): Promise<void> {
    if (!this.isWanted() || !('wakeLock' in navigator)) return;
    const lock = await navigator.wakeLock.request('screen').catch(() => null);
    if (this.isWanted()) this.lock = lock;
    else void lock?.release();
  }

  release(): void {
    void this.lock?.release();
    this.lock = null;
  }
}
