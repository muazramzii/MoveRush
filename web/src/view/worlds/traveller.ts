import type { World } from '../world';
import type { WorldId } from './plan';

/** How long a choice has to rest before the world is built. */
const REST_MS = 140;

/** Goes to the world that somebody chose. Whoever passes several quickly only gets the one where they stop. */
export class Traveller {
  private goal: WorldId | null = null;
  /** The last world that was built. */
  private place: WorldId | null = null;
  private waiting: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly open: (id: WorldId) => World,
    private readonly arrive: (world: World) => void
  ) {}

  to(id: WorldId): void {
    if (id === this.goal) return;
    this.goal = id;
    clearTimeout(this.waiting);
    if (id === this.place) return;
    const go = () => {
      this.place = id;
      this.arrive(this.open(id));
    };
    // Without a world there is nothing to see yet, so the first one does not wait.
    if (this.place === null) go();
    else this.waiting = setTimeout(go, REST_MS);
  }
}
