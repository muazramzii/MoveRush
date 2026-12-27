import type { Side } from '../motion/detectors';
import { el, replay, shape } from './dom';
import type { HandStrings } from './hand-strings';

/** Buttons that only help somebody who stands at the computer. */
const NEAR = '.near';

/** Its length counts as one. A conic gradient looks the same, but Chrome needs half a second to prepare the first one. */
const ring = (name: string) => shape('circle', { cx: 50, cy: 50, r: 45, pathLength: 1, class: name });

/**
 * Lets a player press the buttons of a screen from across the room. A swipe moves the choice, and both hands up
 * press it. The bar says so, and shows what the camera sees.
 */
export class HandMenu {
  readonly root: HTMLElement;
  /** True while a button is pressed by hand. Whoever does that is still in front of the camera. */
  isPressing = false;
  private readonly view = el('div', { class: 'view' });
  private readonly goal = el('b');
  private readonly hint = el('span');
  private readonly held = ring('held');
  private readonly swipe: HTMLElement;
  private items: HTMLElement[] = [];
  private chosen = 0;
  /** Worlds are chosen with a swipe and started with the main button. */
  private main: HTMLElement | null = null;

  constructor(private readonly t: HandStrings) {
    this.swipe = el('p', { class: 'swipe' }, el('i', { class: 'arrow', attr: { 'data-side': 'left' } }), this.hint, el('i', { class: 'arrow', attr: { 'data-side': 'right' } }));
    this.root = el('aside', { class: 'hand-menu' }, this.view, el('p', { class: 'raise' }, el('i', { class: 'hold' }, shape('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, ring('all'), this.held)), el('span', {}, t.raise), this.goal), this.swipe);
  }

  /** Takes over the buttons of a screen. */
  open(screen: HTMLElement, picture: HTMLCanvasElement | null): void {
    const cards = [...screen.querySelectorAll<HTMLElement>('.card')];
    const hasCards = cards.length > 0;
    this.main = hasCards ? screen.querySelector<HTMLElement>('.main') : null;
    this.items = hasCards ? cards : [...screen.querySelectorAll<HTMLElement>(`.button:not([disabled]):not(${NEAR})`)];
    this.hint.textContent = hasCards ? this.t.swipeWorlds : this.t.swipe;
    this.view.replaceChildren(...(picture ? [picture] : []));
    this.view.hidden = !picture;
    this.swipe.classList.remove('fresh');
    this.choose(hasCards ? cards.findIndex(card => card.getAttribute('aria-pressed') === 'true') : 0);
    // Keys and hands move the same choice.
    screen.addEventListener('focusin', ({ target }) => {
      const index = this.items.indexOf(target as HTMLElement);
      if (index >= 0) this.choose(index);
    });
  }

  close(): void {
    this.items = [];
    this.main = null;
  }

  /** Takes the panel away. The buttons stay, for a mouse or keys. */
  leave(): void {
    this.close();
    this.root.remove();
  }

  step(side: Side): void {
    const { items } = this;
    if (items.length === 0) return;
    this.choose((this.chosen + side + items.length) % items.length);
    const item = items[this.chosen]!;
    item.focus({ preventScroll: this.main !== null });
    this.swipe.dataset.side = side < 0 ? 'left' : 'right';
    replay(this.swipe, 'fresh');
  }

  press(): void {
    const button = this.main ?? this.items[this.chosen];
    this.isPressing = true;
    button?.click();
    this.isPressing = false;
  }

  /** How long the hands have been up, from zero to one, and whether the player is in the picture. */
  update(progress: number, isSeen: boolean): void {
    if (this.items.length === 0) return;
    this.held.style.strokeDashoffset = (1 - progress).toFixed(2);
    this.root.dataset.state = isSeen ? 'good' : 'lost';
    const text = isSeen ? (this.main ?? this.items[this.chosen])!.textContent : this.t.unseen;
    if (this.goal.textContent !== text) this.goal.textContent = text;
  }

  private choose(index: number): void {
    this.chosen = Math.max(index, 0);
    for (const [i, item] of this.items.entries()) item.classList.toggle('chosen', i === this.chosen && !this.main);
  }
}
