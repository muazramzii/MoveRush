import type { GameEvent } from '../game/game';
import type { Run } from '../sim/run';
import { laneX } from './scale';
import type { Stage } from './stage';

/** Answers what happens in the game with something to look at. */
export class Feedback {
  private crashedAt = 0;

  constructor(
    private readonly stage: Stage,
    /** Where a coin was picked up, in pixels of the page. */
    private readonly collect: (x: number, y: number) => void
  ) {}

  hear(event: GameEvent, run: Run | undefined, now: number): void {
    const { stage } = this;
    const x = run ? laneX(run.lanePlace) : 0;
    if (event.type === 'coins') {
      const height = run?.isAirborne ? 2 : 1;
      stage.effects.coin(x, height);
      this.collect(...stage.screenOf(x, height));
    }
    if (event.type === 'missed') stage.effects.crash(x);
    if (event.type !== 'phase') return;
    if (event.phase === 'countdown') stage.show('run');
    if (event.phase === 'crashed') {
      this.crashedAt = now;
      stage.effects.crash(x);
    }
  }

  celebrate(run: Run | undefined): void {
    this.stage.effects.celebrate(run ? laneX(run.lanePlace) : 0);
  }

  /** Seconds since the hit that ended the run. */
  crashedFor(run: Run | undefined, now: number): number | null {
    return run?.isCrashed ? now - this.crashedAt : null;
  }
}
