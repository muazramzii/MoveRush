type Child = Node | string | null | false;
type Handler = (event: Event) => void;

/** Makes an element. Text is always set as text, never read as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: { class?: string; on?: Partial<Record<string, Handler>>; attr?: Record<string, string | boolean> } = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (options.class) element.className = options.class;
  for (const [name, value] of Object.entries(options.attr ?? {})) {
    if (value !== false) element.setAttribute(name, value === true ? '' : value);
  }
  for (const [name, handler] of Object.entries(options.on ?? {})) if (handler) element.addEventListener(name, handler);
  element.append(...children.filter((child): child is Node | string => child !== null && child !== false));
  return element;
}

const SVG = 'http://www.w3.org/2000/svg';

/** Makes a part of a drawing. */
export function shape(tag: string, attributes: Record<string, string | number>, ...children: (Node | string)[]): SVGElement {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  element.append(...children);
  return element;
}

/** `plain back` leads out of a screen and sounds like it. */
export const button = (text: string, press: () => void, kind: 'main' | 'side' | 'plain' | 'plain back' = 'side') =>
  el('button', { class: `button ${kind}`, attr: { type: 'button' }, on: { click: press } }, text);

/** Buttons of which one is chosen. */
export function optionRow<T>(options: readonly (readonly [T, string])[], chosen: T, choose: (value: T) => void): HTMLElement {
  const row = el('div', { class: 'options' });
  for (const [value, text] of options) {
    const own: HTMLButtonElement = el('button', { class: 'option', attr: { type: 'button', 'aria-pressed': String(value === chosen) } }, text);
    own.addEventListener('click', () => {
      for (const other of row.children) other.setAttribute('aria-pressed', String(other === own));
      choose(value);
    });
    row.append(own);
  }
  return row;
}

/** Turns the sound on and off. Its words say what it does next, and its picture how it is now. */
export function muteButton(isMuted: boolean, words: { readonly mute: string; readonly unmute: string }, press: () => void): HTMLButtonElement {
  const own = el('button', { class: 'button plain mute near', attr: { type: 'button' }, on: { click: press } }, el('span'));
  showMute(own, isMuted, words);
  return own;
}

export function showMute(own: HTMLElement, isMuted: boolean, words: { readonly mute: string; readonly unmute: string }): void {
  own.dataset.muted = String(isMuted);
  own.firstElementChild!.textContent = isMuted ? words.unmute : words.mute;
}

/** What stays when a screen is built again: how far it was scrolled, and which button had the focus. Gives a function that puts both back. */
export function placeIn(root: HTMLElement, scroller: string): () => void {
  const buttons = () => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const top = root.querySelector(scroller)?.scrollTop ?? 0;
  const all = buttons();
  const index = all.indexOf(document.activeElement as HTMLElement);
  const text = all[index]?.textContent;
  return () => {
    const now = buttons();
    // Its number may have changed, its words only with the language.
    const same = now[index]?.textContent === text ? now[index] : (now.find(item => text && item.textContent === text) ?? now[index]);
    if (index >= 0) same?.focus({ preventScroll: true });
    root.querySelector(scroller)?.scrollTo({ top });
  };
}

/** Buttons whose middles are closer than this are in one row. */
const ROW = 16;
const FOCUSABLE = 'button:not([disabled]), select, input, [tabindex="0"]';

/** Moves between buttons with the arrow keys, as on a television. */
export function moveFocus(root: HTMLElement, key: string): boolean {
  const from = document.activeElement;
  const all = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(item => item.offsetParent !== null);
  if (all.length === 0) return false;
  if (!(from instanceof HTMLElement) || !all.includes(from)) {
    all[0]!.focus();
    return true;
  }
  const middle = (item: HTMLElement) => {
    const { left, top, width, height } = item.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  };
  const start = middle(from);
  const isSideways = key === 'ArrowLeft' || key === 'ArrowRight';
  const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
  const ahead = all
    .map(item => {
      const { x, y } = middle(item);
      return { item, along: (isSideways ? x - start.x : y - start.y) * sign, beside: Math.abs(isSideways ? y - start.y : x - start.x) };
    })
    .filter(({ item, along }) => item !== from && along >= 8);
  // Up and down go to the next row and never over it, wherever in the row its buttons are.
  const row = isSideways ? Infinity : Math.min(...ahead.map(({ along }) => along)) + ROW;
  const far = ({ along, beside }: { along: number; beside: number }) => (isSideways ? along + beside * 2 : beside);
  const [best] = ahead.filter(({ along }) => along <= row).sort((a, b) => far(a) - far(b));
  best?.item.focus();
  return best !== undefined;
}

/** Starts a short animation again from the beginning. */
export function replay(element: HTMLElement, name: string): void {
  element.classList.remove(name);
  element.getBoundingClientRect();
  element.classList.add(name);
}
