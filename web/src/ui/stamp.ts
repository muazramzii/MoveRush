import type { WorldId } from '../view/worlds/plan';

const SVG = 'http://www.w3.org/2000/svg';

/** One sign for each world, drawn with a pen of one width in a square of 64. */
const SIGNS: Readonly<Record<WorldId, string>> = {
  // An ear of rice
  sawah: 'M25 54 C25 38 29 26 42 13 M30 36 C22 36 18 31 18 25 C26 25 30 29 30 36 M34 27 C27 25 25 20 26 14 C33 16 36 20 34 27 M29 42 C37 43 42 39 43 32 C35 32 30 35 29 42 M34 31 C42 31 46 27 47 20 C39 21 35 25 34 31',
  // A house on stilts
  kampung: 'M9 33 L32 14 L55 33 M17 30 V44 H47 V30 M20 44 V54 M32 44 V54 M44 44 V54 M28 44 V35 H36 V44',
  // Towers
  metro: 'M13 54 V32 H24 V54 M24 54 V19 L32 10 L40 19 V54 M40 54 V27 H51 V54 M9 54 H55 M32 24 V28 M32 35 V39',
  // A paper lamp
  heritage: 'M32 7 V16 M21 16 H43 M21 42 H43 M21 16 C8 23 8 35 21 42 M43 16 C56 23 56 35 43 42 M28 16 C23 24 23 34 28 42 M36 16 C41 24 41 34 36 42 M32 42 V48 M28 48 V56 M32 48 V56 M36 48 V56 M28 48 H36',
  // A boat with a sail
  coast: 'M12 38 H52 L45 47 H19 Z M31 38 V11 L47 32 H31 M9 55 C14 51 18 51 23 55 C28 59 32 59 37 55 C42 51 46 51 51 55',
  // A great mountain above the mist
  borneo: 'M7 44 L25 16 L33 28 L39 20 L57 44 M12 52 H40 M46 52 H52 M20 24 L26 28 L31 25',
  // An umbrella
  penang: 'M9 33 C11 19 21 12 32 12 C43 12 53 19 55 33 C50 28 44 28 40 33 C36 28 28 28 24 33 C20 28 14 28 9 33 M32 12 V8 M32 31 V49 C32 56 23 56 23 49',
  // A long boat and its paddle
  river: 'M7 33 C16 43 48 43 57 33 C52 47 12 47 7 33 M42 9 L30 38 M27 44 L23 54 M9 56 C14 52 18 52 23 56 M37 56 C42 52 46 52 51 56'
};

function shape(tag: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

/** The stamp of a world, or the empty place for it. What it means stands beside it in words. */
export function stamp(world: WorldId, isEarned: boolean): SVGElement {
  const root = shape('svg', { viewBox: '0 0 120 120', class: isEarned ? 'stamp earned' : 'stamp', 'aria-hidden': 'true' });
  const sign = shape('path', { d: SIGNS[world], transform: 'translate(28 28)', class: 'sign' });
  root.append(shape('circle', { cx: 60, cy: 60, r: 56, class: 'paper' }), shape('circle', { cx: 60, cy: 60, r: 47, class: 'ring' }), sign);
  return root;
}
