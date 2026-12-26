import type { Entry } from '../online/boards';
import { el } from './dom';
import type { Strings } from './strings';

/** Places that stand on the podium. */
export const STEPS = 3;

/** The first three. They are read in their order, and stand with the first in the middle. */
export function podium(t: Strings, entries: readonly Entry[]): HTMLElement {
  return el(
    'ol',
    { class: 'podium' },
    ...entries.slice(0, STEPS).map(({ rank, name, coins, isMe }) =>
      el(
        'li',
        { class: isMe ? 'me' : '' },
        el('p', { class: 'name' }, name, isMe ? el('span', { class: 'you' }, t.online.you) : null),
        el('p', { class: 'number' }, el('b', {}, String(coins)), ` ${t.coins}`),
        el('p', { class: 'step' }, String(rank))
      )
    )
  );
}
