import { el } from './dom';
import type { Strings } from './strings';

/** Fills the screen with the game, or gives the browser back. Browsers only do so after a key or a press. */
export async function toggleFullScreen(): Promise<void> {
  if (!document.fullscreenEnabled) return;
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined);
}

/** The button for it, or nothing where the browser cannot fill the screen, as on an iPhone. The styles show one of the two words. */
export function fullScreenButton(t: Strings): HTMLButtonElement | null {
  if (!document.fullscreenEnabled) return null;
  const press = () => void toggleFullScreen();
  return el('button', { class: 'button plain full', attr: { type: 'button' }, on: { click: press } }, el('span', { class: 'enter' }, t.full), el('span', { class: 'leave' }, t.leaveFull));
}
