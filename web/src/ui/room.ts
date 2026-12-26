const SVG = 'http://www.w3.org/2000/svg';

function shape(tag: string, attributes: Record<string, string | number>, ...children: (Node | string)[]): SVGElement {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  element.append(...children);
  return element;
}

const INK = '#102b2b';
const FOREST = '#164c42';
const IVORY = '#f7f4e8';
const LIME = '#c4f35c';
const AQUA = '#69d0e5';
const SLATE = '#a9bfba';
const FLOOR = 440;

const box = (x: number, y: number, width: number, height: number, fill: string, rx = 6) => shape('rect', { x, y, width, height, rx, fill });
const limb = (d: string, stroke: string, width: number) =>
  shape('path', { d, stroke, 'stroke-width': width, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });

/** A living room from the side: where the camera stands, what it sees, and how far away the player is. */
export function room(distance: string): SVGElement {
  const wall = box(0, 0, 960, 540, INK, 0);
  const floor = box(0, FLOOR, 960, 100, FOREST, 0);
  // From the lens past the hair and the shoes: the whole body has to be inside.
  const sight = shape('path', { d: `M226 268 L842 78 L842 ${FLOOR + 18} Z`, fill: AQUA, opacity: 0.16 });
  const cabinet = shape('g', {}, box(92, 352, 150, 76, '#785842'), box(108, 428, 12, 14, '#4d3829', 2), box(214, 428, 12, 14, '#4d3829', 2));
  const screen = shape('g', {}, box(142, 132, 26, 200, SLATE), box(164, 138, 8, 188, AQUA, 3), box(146, 330, 20, 24, SLATE, 3));
  const camera = shape('g', {}, box(188, 256, 34, 26, IVORY), shape('circle', { cx: 222, cy: 269, r: 9, fill: LIME }), box(198, 282, 12, 70, SLATE, 3));
  // Clothes and stance of a grown-up who faces the screen.
  const player = shape(
    'g',
    {},
    limb('M716 292 L728 358 L738 420', '#2c6e8f', 30),
    limb('M716 292 L704 358 L708 420', '#3b86ab', 30),
    limb('M738 428 L718 430 M708 428 L688 430', IVORY, 20),
    limb('M718 206 L718 286', LIME, 50),
    limb('M722 204 L734 250 L706 280', '#a9d84a', 18),
    shape('circle', { cx: 712, cy: 142, r: 32, fill: '#b97a4d' }),
    shape('path', { d: 'M682 136 a32 32 0 1 1 62 16 q-6 -20 -28 -22 q-20 0 -34 6 Z', fill: '#2b1d18' })
  );
  const space = shape('path', { d: `M590 ${FLOOR + 22} H846`, stroke: LIME, 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-dasharray': '26 20' });
  const arrow = limb(`M242 ${FLOOR + 62} H704 M262 ${FLOOR + 48} L242 ${FLOOR + 62} L262 ${FLOOR + 76} M684 ${FLOOR + 48} L704 ${FLOOR + 62} L684 ${FLOOR + 76}`, IVORY, 6);
  const plate = box(338, FLOOR + 38, 270, 48, FOREST, 0);
  const label = shape('text', { x: 473, y: FLOOR + 73, 'text-anchor': 'middle', fill: IVORY, class: 'distance' }, distance);
  return shape('svg', { viewBox: '0 0 960 540', role: 'img', 'aria-label': distance }, wall, floor, sight, cabinet, screen, camera, space, player, arrow, plate, label);
}
