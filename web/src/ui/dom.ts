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

export const button = (text: string, press: () => void, kind: 'main' | 'side' | 'plain' = 'side') =>
  el('button', { class: `button ${kind}`, attr: { type: 'button' }, on: { click: press } }, text);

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
  let best: HTMLElement | null = null;
  let least = Infinity;
  for (const item of all) {
    const { x, y } = middle(item);
    const along = (isSideways ? x - start.x : y - start.y) * sign;
    const beside = Math.abs(isSideways ? y - start.y : x - start.x);
    if (item === from || along < 8) continue;
    const far = along + beside * 2;
    if (far < least) [best, least] = [item, far];
  }
  best?.focus();
  return best !== null;
}
