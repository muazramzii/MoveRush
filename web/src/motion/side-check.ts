import type { MotionFlow } from './flow';

/** After so many leans to the wrong side, the camera is probably mirrored. */
const WRONG_SIDES = 2;

/** Notices when somebody who is asked to lean to the left leans to the right, again and again. */
export class SideCheck {
  private wrong = 0;
  private last = 0;

  restart(): void {
    this.wrong = this.last = 0;
  }

  /** Returns true as soon as the sides are probably swapped. */
  see({ side, stage, practised }: Pick<MotionFlow, 'side' | 'stage' | 'practised'>): boolean {
    const isNew = side !== this.last;
    this.last = side;
    return isNew && side === 1 && stage === 'practice' && !practised.has('left') && ++this.wrong >= WRONG_SIDES;
  }
}
