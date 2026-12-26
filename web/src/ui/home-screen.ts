import type { Best } from '../game/store';
import { WORLD_IDS, type WorldId } from '../view/worlds/plan';
import { button, el, muteButton } from './dom';
import type { Wishes } from './screens';
import type { Strings } from './strings';

/** The wordmark: letters that lean into the run. */
const mark = () => el('p', { class: 'mark', attr: { 'aria-label': 'MoveRush' } }, el('span', {}, 'Move'), el('b', {}, 'Rush'));

const record = (label: string, best: Best | null) =>
  best ? el('p', { class: 'record' }, el('i', { class: 'coin' }), el('b', {}, String(best.coins)), el('span', {}, label)) : null;

/** The first screen: the world and the runner on the right, everything to press on the left. */
export function homeScreen(t: Strings, wishes: Wishes, world: WorldId, best: Best | null, isMuted: boolean): HTMLElement {
  const { name } = t.travel.worlds[world];
  return el(
    'section',
    { class: 'home' },
    el(
      'div',
      { class: 'lead' },
      mark(),
      el('div', { class: 'title' }, el('h1', {}, t.travel.explore), el('p', { class: 'where' }, name), record(t.record, best)),
      el(
        'div',
        { class: 'doors' },
        button(t.start, wishes.start, 'main'),
        button(t.travel.choose, wishes.worlds),
        button(t.online.challenge, wishes.challenge),
        button(t.keyboard, wishes.keyboard, 'plain'),
        el('p', { class: 'small' }, t.privacy)
      )
    ),
    el(
      'nav',
      { class: 'corner' },
      muteButton(isMuted, t.sound, wishes.mute),
      button(t.cast.choose, wishes.runners, 'plain'),
      button(t.settings, wishes.settings, 'plain')
    )
  );
}

/** A journey along all worlds. The chosen one is also the picture behind the screen. */
export function worldScreen(t: Strings, wishes: Wishes, chosen: WorldId, bestOf: (world: WorldId) => Best | null, choose: (world: WorldId) => void): HTMLElement {
  const name = el('h1');
  const place = el('p', { class: 'where' });
  const mood = el('p', { class: 'advice' });
  const best = el('div');
  const cards = WORLD_IDS.map(id => {
    const text = t.travel.worlds[id];
    const card = el(
      'button',
      { class: 'card', attr: { type: 'button' }, on: { focus: () => select(id), click: () => select(id) } },
      el('img', { attr: { src: `${import.meta.env.BASE_URL}worlds/${id}.jpg`, alt: '', width: '640', height: '360' } }),
      el('b', {}, text.name),
      el('span', {}, text.place)
    );
    return { id, card };
  });
  let shown: WorldId | null = null;
  const select = (id: WorldId) => {
    if (id === shown) return;
    shown = id;
    const text = t.travel.worlds[id];
    name.textContent = text.name;
    place.textContent = `${t.travel.inspired} ${text.place}`;
    mood.textContent = text.mood;
    best.replaceChildren(...[record(t.travel.best, bestOf(id))].filter(each => each !== null));
    for (const other of cards) other.card.setAttribute('aria-pressed', String(other.id === id));
    const calm = document.documentElement.classList.contains('calm');
    cards.find(other => other.id === id)?.card.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    choose(id);
  };
  const screen = el(
    'section',
    { class: 'home worlds' },
    el(
      'div',
      { class: 'lead' },
      el('div', { class: 'title' }, name, place, mood, best),
      el('div', { class: 'doors' }, button(t.travel.runHere, wishes.start, 'main'), button(t.keyboard, wishes.keyboard, 'plain'), button(t.home, wishes.home, 'plain back'))
    ),
    el('ol', { class: 'journey', attr: { 'aria-label': t.travel.choose } }, ...cards.map(({ card }) => el('li', {}, card)))
  );
  select(chosen);
  return screen;
}
