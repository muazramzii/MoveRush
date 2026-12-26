import type { World } from '../world';
import { borneo } from './borneo';
import { coast } from './coast';
import { heritage } from './heritage';
import { kampung } from './kampung';
import { metro } from './metro';
import type { WorldId, WorldPlan } from './plan';
import { penang } from './penang';
import { river } from './river';
import { sawah } from './sawah';
import { Scenery } from './scenery';

export { WORLD_IDS, type WorldId } from './plan';

export const PLANS: Readonly<Record<WorldId, WorldPlan>> = { sawah, kampung, metro, heritage, coast, borneo, penang, river };

/** The same seed gives the same order of places. */
export const openWorld = (id: WorldId, seed = 1): World => new Scenery(PLANS[id], seed);
