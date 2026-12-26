import { missingStamps } from '../game/stamps';
import type { Choices } from '../game/store';
import { CAST, HEADWEAR, lookOf, OUTFIT_IDS, OUTFITS, RUNNER_IDS, SKIN_IDS, SKINS, type LookChoice } from '../view/characters/cast';
import { button, el } from './dom';
import type { Strings } from './strings';

/** Chooses who runs. The runner beside the panel is the picture of every choice. */
export function runnerScreen(t: Strings, choices: Choices, stamps: number, change: (part: Partial<LookChoice>) => void, close: () => void): HTMLElement {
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
  const cloth = ({ jacket, panel, trim }: { jacket: string; panel: string; trim: string }) => {
    const badge = el('i', { class: 'outfit' });
    badge.style.background = `linear-gradient(118deg, ${jacket} 46%, ${trim} 46% 56%, ${panel} 56%)`;
    return badge;
  };
  const runners = RUNNER_IDS.map(id => {
    // The clothes are chosen below, so the name is enough here.
    return option('who', text.runners[id].name, { runner: id }, () => choices.runner === id);
  });
  const tones = SKIN_IDS.map(id => {
    const press = option('tone', '', { skin: id }, () => lookOf(choices).skin === SKINS[id], text.tones[id]);
    press.style.setProperty('--tone', SKINS[id]);
    return press;
  });
  const wear = HEADWEAR.map(id => option('option', text.headwear[id], { headwear: id }, () => lookOf(choices).headwear === id));
  const own = option('', '', { outfit: 'own' }, () => choices.outfit === 'own');
  presses.push(() => own.replaceChildren(cloth(CAST[choices.runner]), el('span', {}, text.outfits.own)));
  const outfits = OUTFIT_IDS.map(id => {
    const missing = missingStamps(id, stamps);
    const press = missing > 0 ? el('button', { attr: { type: 'button', 'aria-disabled': 'true' } }) : option('', '', { outfit: id }, () => choices.outfit === id);
    press.append(cloth(OUTFITS[id]), el('span', {}, text.outfits[id]));
    if (missing > 0) press.append(el('small', {}, text.closed(missing)));
    return press;
  });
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
        group(text.clothes, 'clothes', [own, ...outfits]),
        group(text.skin, 'tones', tones),
        group(text.head, 'options', wear)
      ),
      el('div', { class: 'doors' }, button(t.done, close, 'main'), el('p', { class: 'small' }, text.same))
    )
  );
}
