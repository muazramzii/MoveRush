import type { Choices } from '../game/store';
import { LOUDEST } from '../sound/mixer';
import { button, el } from './dom';
import type { Strings } from './strings';

/** All choices on one page. Each takes effect at once or with the next run, and is kept in the browser. */
export function settingsScreen(
  t: Strings,
  choices: Choices,
  cameras: readonly { id: string; name: string }[],
  change: (choices: Partial<Choices>) => void,
  close: () => void
): HTMLElement {
  const pick = <K extends keyof Choices>(name: string, key: K, options: readonly (readonly [Choices[K], string])[]) =>
    el(
      'fieldset',
      {},
      el('legend', {}, name),
      el(
        'div',
        { class: 'options' },
        ...options.map(([value, text]) =>
          el(
            'button',
            {
              class: 'option',
              attr: { type: 'button', 'aria-pressed': String(choices[key] === value) },
              on: {
                click: event => {
                  change({ [key]: value });
                  const own = event.currentTarget as HTMLElement;
                  own.parentElement!.querySelectorAll('button').forEach(other => other.setAttribute('aria-pressed', String(other === own)));
                }
              }
            },
            text
          )
        )
      )
    );
  const slide = (name: string, key: 'master' | 'music' | 'effects' | 'ambience') => {
    const value = el('output', {}, String(choices[key]));
    const range = el('input', {
      attr: { type: 'range', id: `volume-${key}`, min: '0', max: String(LOUDEST), step: '1', value: String(choices[key]) },
      on: {
        input: () => {
          value.textContent = range.value;
          range.style.setProperty('--set', `${(range.valueAsNumber / LOUDEST) * 100}%`);
          change({ [key]: range.valueAsNumber });
        }
      }
    });
    range.style.setProperty('--set', `${(choices[key] / LOUDEST) * 100}%`);
    return el('div', { class: 'slide' }, el('label', { attr: { for: range.id } }, name), range, value);
  };
  const group = (title: string | null, ...content: (HTMLElement | null)[]) => el('div', { class: 'group' }, title && el('h2', {}, title), ...content);
  const yesNo = [
    [true, t.on],
    [false, t.off]
  ] as const;
  return el(
    'section',
    { class: 'settings', attr: { 'aria-label': t.settings } },
    el('header', { class: 'edge' }, el('h1', {}, t.settings), button(t.done, close, 'main')),
    el(
      'div',
      { class: 'choices' },
      group(
        null,
        pick(t.language, 'language', [
          ['ms', 'Bahasa Melayu'],
          ['en', 'English']
        ])
      ),
      group(t.sound.title, slide(t.sound.master, 'master'), slide(t.sound.music, 'music'), slide(t.sound.effects, 'effects'), slide(t.sound.ambience, 'ambience')),
      group(
        t.movement,
        pick(t.sensitivity, 'sensitivity', [
          ['gentle', t.gentle],
          ['normal', t.normal],
          ['firm', t.firm]
        ]),
        pick(t.jumpStyle, 'jump', [
          ['hop', t.hop],
          ['hands', t.hands]
        ]),
        pick(t.laneStyle, 'lanes', [
          ['lean', t.lean],
          ['position', t.position]
        ]),
        pick(t.running, 'isAlwaysRunning', [
          [true, t.always],
          [false, t.marching]
        ]),
        cameras.length > 0 ? pick(t.camera, 'camera', cameras.map(camera => [camera.id, camera.name] as const)) : null,
        pick(t.mirror, 'isMirrored', yesNo)
      ),
      group(
        t.picture,
        pick(t.quality, 'quality', [
          ['auto', t.auto],
          ['low', t.low],
          ['medium', t.medium],
          ['high', t.high]
        ]),
        pick(t.calm, 'isCalm', yesNo),
        pick(t.preview, 'hasPreview', yesNo),
        pick(t.diagnostics, 'hasDiagnostics', yesNo)
      )
    ),
    el('p', { class: 'small' }, `${t.nextRun} `, el('a', { attr: { href: `${import.meta.env.BASE_URL}pose/licences.txt`, target: '_blank' } }, t.licences))
  );
}
