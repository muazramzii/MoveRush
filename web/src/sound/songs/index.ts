import type { WorldId } from '../../view/worlds/plan';
import type { Song } from '../score';
import { home } from './home';
import { kampung } from './kampung';
import { sawah } from './sawah';

export type SongId = WorldId | 'home';

export const SONGS: Readonly<Record<SongId, Song>> = { home, sawah, kampung };
