import * as THREE from 'three';
import { ball, box, cut, limb, rod, type Part } from '../shapes';
import type { Look } from './cast';

export const SIZES = { thigh: 0.41, shin: 0.41, ankle: 0.085, torso: 0.5, upperArm: 0.27 } as const;
const { thigh, shin, ankle, torso, upperArm } = SIZES;

/** Half the width of the diagonal line on the jacket. */
const SASH = 0.02;
const acrossJacket = (x: number, y: number) => y - 0.24 + x * 1.05;

/** From the waist to the neck: half the width and the height. */
const JACKET = [
  [0.0001, -0.055],
  [0.13, -0.055],
  [0.17, -0.04],
  [0.17, 0.01],
  [0.153, 0.07],
  [0.157, 0.15],
  [0.179, 0.27],
  [0.197, 0.36],
  [0.19, 0.42],
  [0.15, 0.462],
  [0.09, 0.49],
  [0.0001, 0.5]
] as const;

/** A loose jacket: narrow at the waist, wide at the shoulders, flat from front to back, with a diagonal panel. */
function jacketShape(look: Look): THREE.BufferGeometry {
  const outline = new THREE.SplineCurve(JACKET.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(44);
  let shape: THREE.BufferGeometry = new THREE.LatheGeometry(outline, 40).toNonIndexed();
  shape.scale(1, 1, 0.7);
  for (const line of [-SASH, SASH]) shape = cut(shape, (x, y) => acrossJacket(x, y) - line);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const [base, panel, trim] = [look.jacket, look.panel, look.trim].map(color => new THREE.Color(color)) as [THREE.Color, THREE.Color, THREE.Color];
  for (let i = 0; i < place.count; i += 3) {
    const middle = (axis: 'getX' | 'getY') => (place[axis](i) + place[axis](i + 1) + place[axis](i + 2)) / 3;
    const across = acrossJacket(middle('getX'), middle('getY'));
    const color = Math.abs(across) < SASH ? trim : across < 0 ? panel : base;
    for (let k = 0; k < 3; k++) colors.set([color.r, color.g, color.b], (i + k) * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

const collar = (look: Look): Part => ({
  shape: new THREE.TorusGeometry(0.083, 0.027, 10, 30),
  color: look.panel,
  at: [0, torso - 0.012, 0.002],
  turn: [1.46, 0, 0],
  scale: [1, 0.86, 1]
});

/** Lies on the jacket from the waist over the shoulder to the pack. */
function strap(side: number): THREE.BufferGeometry {
  const front = [0.17, 0.23, 0.29, 0.35, 0.4, 0.44].map(y => {
    const after = JACKET.findIndex(([, height], i) => i > 1 && height >= y);
    const [[r0, y0], [r1, y1]] = [JACKET[after - 1]!, JACKET[after]!];
    const radius = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    const x = 0.112 - y * 0.05;
    return new THREE.Vector3(side * x, y, -0.7 * Math.sqrt(radius ** 2 - x ** 2) - 0.004);
  });
  const way = [...front, new THREE.Vector3(side * 0.088, 0.485, -0.015), new THREE.Vector3(side * 0.09, 0.45, 0.085), new THREE.Vector3(side * 0.09, 0.38, 0.135)];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way), 26, 0.017, 7);
}

const BACK: Readonly<Record<Look['back'], (look: Look) => Part[]>> = {
  // A folded hood gives the back a shape of its own.
  hood: look => [
    { shape: new THREE.TorusGeometry(0.105, 0.048, 8, 18), color: look.panel, at: [0, torso - 0.045, 0.035], turn: [1.2, 0, 0], scale: [1, 1, 0.9] },
    { shape: ball(0.1), color: look.panel, at: [0, torso - 0.1, 0.115], scale: [1.05, 0.85, 0.42] }
  ],
  pouch: look => [
    collar(look),
    { shape: rod(0.168, 0.17, 0.034, 30), color: look.trim, at: [0, 0.03, 0], scale: [1, 1, 0.72] },
    { shape: box(0.17, 0.085, 0.06, 0.028), color: look.panel, at: [0, 0.032, 0.135] },
    { shape: box(0.11, 0.012, 0.012, 0.005), color: look.trim, at: [0, 0.048, 0.166] }
  ],
  pack: look => [
    collar(look),
    { shape: box(0.21, 0.26, 0.075, 0.035), color: look.trim, at: [0, 0.29, 0.15] },
    { shape: box(0.15, 0.09, 0.03, 0.014), color: look.panel, at: [0, 0.24, 0.189] },
    { shape: box(0.13, 0.014, 0.012, 0.005), color: look.sole, at: [0, 0.345, 0.189] },
    ...[-1, 1].map((side): Part => ({ shape: strap(side), color: look.trim }))
  ]
};

export const chestParts = (look: Look): Part[] => [
  { shape: jacketShape(look), color: look.jacket },
  { shape: limb(0.052, 0.056, 0.1), color: look.skin, at: [0, torso + 0.05, 0] },
  ...BACK[look.back](look)
];

export const hipParts = (look: Look): Part[] => [
  { shape: ball(0.15, 18), color: look.legs === 'leggings' ? look.jacket : look.trousers, scale: [1.02, 0.72, 0.68], at: [0, 0.005, 0] }
];

export function thighParts(look: Look): Part[] {
  if (look.legs === 'shorts') {
    return [
      { shape: limb(0.07, 0.058, thigh), color: look.skin },
      { shape: rod(0.1, 0.102, 0.25, 16), color: look.trousers, at: [0, -0.115, 0] },
      { shape: ball(0.1), color: look.trousers },
      { shape: rod(0.1035, 0.1045, 0.022, 16), color: look.trim, at: [0, -0.232, 0] }
    ];
  }
  if (look.legs === 'leggings') {
    // Short trousers over the long ones.
    return [
      { shape: limb(0.09, 0.064, thigh, 16), color: look.trousers },
      { shape: rod(0.1, 0.106, 0.15, 16), color: look.jacket, at: [0, -0.07, 0] },
      { shape: ball(0.1, 16), color: look.jacket },
      { shape: rod(0.1075, 0.1085, 0.018, 16), color: look.trim, at: [0, -0.138, 0] }
    ];
  }
  return [{ shape: limb(0.1, 0.066, thigh, 16), color: look.trousers }];
}

export function shinParts(look: Look): Part[] {
  if (look.legs === 'shorts') {
    return [
      { shape: limb(0.058, 0.04, shin * 0.98), color: look.skin },
      { shape: rod(0.051, 0.047, 0.13, 12), color: look.sole, at: [0, -shin + 0.1, 0] },
      { shape: rod(0.0535, 0.053, 0.018, 12), color: look.trim, at: [0, -shin + 0.145, 0] }
    ];
  }
  if (look.legs === 'leggings') {
    return [
      { shape: limb(0.061, 0.041, shin * 0.98), color: look.trousers },
      { shape: rod(0.0605, 0.0585, 0.03, 12), color: look.panel, at: [0, -0.1, 0] },
      { shape: rod(0.0575, 0.0565, 0.018, 12), color: look.trim, at: [0, -0.15, 0] }
    ];
  }
  return [
    { shape: limb(0.067, 0.046, shin * 0.72), color: look.trousers },
    { shape: limb(0.044, 0.036, shin * 0.98), color: look.skin },
    { shape: rod(0.0515, 0.0505, 0.022, 12), color: look.panel, at: [0, -shin * 0.68, 0] }
  ];
}

/** Larger than real ones: from behind they show best that somebody runs. */
export const shoeParts = (look: Look): Part[] => [
  { shape: box(0.112, 0.04, 0.3, 0.019), color: look.sole, at: [0, -ankle + 0.02, -0.058] },
  { shape: ball(0.062), color: look.shoes, at: [0, -0.036, -0.115], scale: [0.88, 0.62, 1.45] },
  { shape: ball(0.062), color: look.shoes, at: [0, -0.018, 0.018], scale: [0.86, 1, 1.15] },
  { shape: box(0.112, 0.024, 0.055, 0.01), color: look.panel, at: [0, -0.028, 0.05] }
];

export const upperArmParts = (look: Look, side: number): Part[] => [
  { shape: limb(0.066, 0.052, upperArm), color: side < 0 ? look.panel : look.jacket }
];

export function lowerArmParts(look: Look, side: number): Part[] {
  const parts: Part[] = [
    { shape: limb(0.053, 0.043, 0.2), color: look.jacket },
    { shape: rod(0.0455, 0.0445, 0.02, 14), color: look.trim, at: [0, -0.205, 0] },
    { shape: limb(0.034, 0.03, 0.24), color: look.skin },
    { shape: ball(0.056), color: look.skin, at: [0, -0.29, 0], scale: [0.78, 1.05, 1] },
    { shape: ball(0.024, 8), color: look.skin, at: [-side * 0.034, -0.265, -0.034] }
  ];
  // The wrist tracker.
  if (side < 0) {
    parts.push({ shape: rod(0.045, 0.045, 0.036, 14), color: '#16282b', at: [0, -0.235, 0] });
    parts.push({ shape: box(0.02, 0.05, 0.05, 0.007), color: look.trim, at: [side * 0.044, -0.235, 0] });
  }
  return parts;
}
