import type { Choices } from '../game/store';
import type { PracticeMove } from '../motion/flow';
import type { JumpStyle, LaneStyle } from '../motion/settings';
import { button, el, muteButton } from './dom';
import type { Strings } from './strings';

/** What a player can ask for on the screens. */
export interface Wishes {
  readonly start: () => void;
  readonly train: () => void;
  /** From the training to a real run. */
  readonly goOn: () => void;
  readonly keyboard: () => void;
  readonly settings: () => void;
  readonly challenge: () => void;
  readonly worlds: () => void;
  readonly runners: () => void;
  readonly home: () => void;
  readonly go: () => void;
  readonly skipPractice: () => void;
  readonly recalibrate: () => void;
  readonly swapSides: () => void;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly again: () => void;
  readonly openCamera: () => void;
  /** Tries the movements once more. */
  readonly practise: () => void;
  /** Opens the camera only to try the movements. */
  readonly testMoves: () => void;
  readonly choose: (part: Partial<Choices>) => void;
  readonly mute: () => void;
}

/** What the player has to do for a movement, in the way they chose. */
export function moveName(t: Strings, move: PracticeMove, jump: JumpStyle, lanes: LaneStyle): string {
  if (move === 'jump' && jump === 'hands') return t.raise;
  if (lanes === 'position' && move === 'left') return t.stepLeft;
  return lanes === 'position' && move === 'right' ? t.stepRight : t.moves[move];
}

export function pauseScreen(t: Strings, wishes: Wishes, hasCamera: boolean, isMuted: boolean): HTMLElement {
  const settings = button(t.settings, wishes.settings);
  settings.classList.add('near');
  return el(
    'section',
    { class: 'panel', attr: { role: 'dialog', 'aria-label': t.pausedTitle } },
    el('h1', {}, t.pausedTitle),
    button(t.resume, wishes.resume, 'main'),
    button(t.restart, wishes.again),
    hasCamera ? button(t.recalibrate, wishes.recalibrate) : null,
    settings,
    muteButton(isMuted, t.sound, wishes.mute),
    button(t.home, wishes.home, 'plain back')
  );
}

export function lostScreen(t: Strings, wishes: Wishes, title: string, reason: string): HTMLElement {
  return el(
    'section',
    { class: 'panel', attr: { role: 'dialog', 'aria-label': title } },
    el('h1', {}, title),
    el('p', { class: 'advice' }, reason),
    button(t.recalibrate, wishes.recalibrate),
    button(t.home, wishes.home, 'plain back')
  );
}
