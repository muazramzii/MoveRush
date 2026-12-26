import type { WorldId } from '../../view/worlds/plan';
import type { Song } from '../score';
import { borneo } from './borneo';
import { coast } from './coast';
import { heritage } from './heritage';
import { home } from './home';
import { kampung } from './kampung';
import { metro } from './metro';
import { penang } from './penang';
import { river } from './river';
import { sawah } from './sawah';

export type SongId = WorldId | 'home';

export const SONGS: Readonly<Record<SongId, Song>> = { home, sawah, kampung, metro, heritage, coast, borneo, penang, river };
