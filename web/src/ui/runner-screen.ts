import type { Choices } from '../game/store';
import { CAST, HEADWEAR, lookOf, RUNNER_IDS, SKIN_IDS, SKINS, type LookChoice } from '../view/characters/cast';
import { button, el } from './dom';
import type { Strings } from './strings';

/** Chooses who runs. The runner beside the panel is the picture of every choice. */
export function runnerScreen(t: Strings, choices: Choices, change: (part: Partial<LookChoice>) => void, close: () => void): HTMLElement {
  const text = t.cast;
  const name = el('h1');
  const mood = el('p', { class: 'advice' });
  const presses: (() => void)[] = [];
  /** A button that shows whether its choice is the one that is worn. */
  const option = (kind: string, label: string | HTMLElement, part: Partial<LookChoice>, isWorn: () => boolean, spoken?: string) => {
    const press = el('button', { class: kind, attr: { type: 'button', ...(spoken && { 'aria-label': spoken, title: spoken }) }, on: { click: () => {
      change(part);
      refresh();
    } } }, label);
    presses.push(() => press.setAttribute('aria-pressed', String(isWorn())));
    return press;
  };
  const refresh = () => {
    const { name: called, mood: words } = text.runners[choices.runner];
    name.textContent = called;
    mood.textContent = words;
    for (const press of presses) press();
  };
  const runners = RUNNER_IDS.map(id => {
    const { jacket, panel, trim } = CAST[id];
    const badge = el('i', { class: 'outfit' });
    badge.style.background = `linear-gradient(118deg, ${jacket} 46%, ${trim} 46% 56%, ${panel} 56%)`;
    const press = option('who', badge, { runner: id }, () => choices.runner === id);
    press.append(text.runners[id].name);
    return press;
  });
  const tones = SKIN_IDS.map((id, i) => {
    const press = option('tone', '', { skin: id }, () => lookOf(choices).skin === SKINS[i], text.tones[i]);
    press.style.setProperty('--tone', SKINS[i]!);
    return press;
  });
  const wear = HEADWEAR.map(id => option('option', text.headwear[id], { headwear: id }, () => lookOf(choices).headwear === id));
  refresh();
  const group = (title: string, kind: string, options: HTMLElement[]) => el('fieldset', {}, el('legend', {}, title), el('div', { class: kind }, ...options));
  return el(
    'section',
    { class: 'home cast', attr: { 'aria-label': text.choose } },
    el(
      'div',
      { class: 'lead' },
      el('div', { class: 'title' }, name, mood),
      el(
        'div',
        { class: 'wardrobe' },
        el('div', { class: 'team' }, ...runners),
        group(text.skin, 'tones', tones),
        group(text.head, 'options', wear)
      ),
      el('div', { class: 'doors' }, button(t.done, close, 'main'), el('p', { class: 'small' }, text.same))
    )
  );
}
