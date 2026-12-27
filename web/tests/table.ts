import { Game, type GameEvent, type Phase } from '../src/game/game';
import { MotionFlow } from '../src/motion/flow';
import { motionSettings } from '../src/motion/settings';
import { Course } from '../src/sim/course';
import { Hazard } from '../src/sim/rules';
import { expect } from 'vitest';
import { DrawnPlayer } from './drawn-player';

const RATE = 60;

/** A course that hits a runner who does nothing at its first row. */
export const deadly = (() => {
  for (let seed = 0; ; seed++) if (new Course(seed).rows[0]!.hazards[1] !== Hazard.None) return seed;
})();

export class Table {
  readonly game: Game;
  readonly events: GameEvent[] = [];
  readonly phases: Phase[] = [];
  now = 0;

  constructor(readonly player = new DrawnPlayer()) {
    const settings = motionSettings();
    this.game = new Game(new MotionFlow(settings), settings);
    this.game.onEvent = event => {
      this.events.push(event);
      if (event.type === 'phase') this.phases.push(event.phase);
    };
  }

  /** Sixty drawn pictures a second, with a pose for every second one. */
  until(end: number | (() => boolean), patience = 200): this {
    const limit = typeof end === 'number' ? end : this.now + patience;
    for (let i = 0; this.now < limit && !(typeof end === 'function' && end()); i++) {
      if (i % 2 === 0) this.game.see(this.player.pose(this.now), this.now + 0.03);
      this.game.update(this.now);
      this.now += 1 / RATE;
    }
    return this;
  }

  phase(phase: Phase): this {
    this.until(() => this.game.phase === phase);
    expect(this.game.phase).toBe(phase);
    return this;
  }

  /** Measured and practised, on the way into a run. */
  withCamera(seed = deadly): this {
    this.game.flow.setCamera(true);
    this.game.play(seed, 'camera', this.now);
    this.until(() => this.game.flow.stage === 'practice');
    this.game.flow.endPractice();
    expect(this.game.isWaitingForPlayer).toBe(true);
    this.game.go();
    return this.phase('playing');
  }
}
