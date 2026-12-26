import * as THREE from 'three';
import { ball, box, limb, rod, type Part } from '../shapes';
import type { Look } from './cast';

/** The middle of the skull above the neck. The face looks along the way, to negative z. */
const MIDDLE = 0.13;
const SKULL = 0.155;
export const EYES_AT = MIDDLE + 0.008;

const mixed = (color: string, other: string, share: number) => new THREE.Color(color).lerp(new THREE.Color(other), share);

/** Part of a ring in front of the face, in the middle of the angle that is given. */
const arc = (radius: number, thickness: number, middle: number, width: number) =>
  new THREE.TorusGeometry(radius, thickness, 6, 14, width).rotateZ(middle - width / 2);

/** Round above and a little narrower towards the chin, in one piece so that no seam runs through the face. */
function skull(): THREE.BufferGeometry {
  const shape = ball(SKULL, 32);
  const place = shape.getAttribute('position');
  for (let i = 0; i < place.count; i++) {
    const low = Math.max(0, -place.getY(i) / SKULL);
    place.setXYZ(i, place.getX(i) * (0.98 - low * 0.08), place.getY(i) * 1.05, place.getZ(i) * 0.98 - low * 0.012);
  }
  shape.computeVertexNormals();
  return shape;
}

export function headParts(look: Look): Part[] {
  const { skin } = look;
  const blush = mixed(skin, '#e0503f', 0.32);
  const sides = [-1, 1].flatMap((side): Part[] => [
    { shape: arc(0.046, 0.0072, Math.PI / 2 - side * 0.12, 0.95), color: look.hair, at: [side * 0.058, 0.146, -0.1365], turn: [0.1, -side * 0.35, 0] },
    { shape: ball(0.027, 10), color: blush, at: [side * 0.09, 0.09, -0.108], turn: [0, -side * 0.7, 0], scale: [1, 0.72, 0.3] },
    ...(look.headwear === 'scarf' ? [] : [{ shape: ball(0.034, 10), color: skin, at: [side * 0.153, 0.122, 0.005], scale: [0.45, 1, 0.8] } satisfies Part])
  ]);
  return [
    { shape: skull(), color: skin, at: [0, MIDDLE, 0] },
    { shape: ball(0.017, 10), color: mixed(skin, '#e0503f', 0.12), at: [0, 0.108, -0.158], scale: [1.1, 0.9, 1] },
    { shape: arc(0.043, 0.0072, -Math.PI / 2, 1.9), color: mixed(skin, '#5a1713', 0.78), at: [0, 0.099, -0.1535], turn: [-0.2, 0, 0] },
    ...sides,
    ...hairParts(look),
    ...HEADWEAR_PARTS[look.headwear](look)
  ];
}

/** Whites, iris, a light and the line of the lashes. They are a model of their own, so that they can blink. */
export function eyeParts(look: Look): Part[] {
  return [-1, 1].flatMap((side): Part[] => {
    const x = side * 0.057;
    return [
      { shape: ball(0.036, 14), color: '#ffffff', at: [x, 0, -0.127], turn: [0, -side * 0.3, 0], scale: [0.95, 1.28, 0.5] },
      { shape: ball(0.024, 14), color: '#4a2a1a', at: [x - side * 0.003, -0.002, -0.1395], turn: [0, -side * 0.2, 0], scale: [1, 1.22, 0.45] },
      { shape: ball(0.014, 10), color: '#120b09', at: [x - side * 0.003, -0.002, -0.1455], scale: [1, 1.22, 0.45] },
      { shape: ball(0.0078, 8), color: '#ffffff', at: [x + 0.008, 0.012, -0.1512], scale: [1, 1, 0.4] },
      { shape: arc(0.037, 0.0062, Math.PI / 2, 2.5), color: look.hair, at: [x, 0.006, -0.139], turn: [0, -side * 0.3, 0], scale: [0.95, 1.18, 1] }
    ];
  });
}

function hairParts(look: Look): Part[] {
  const { hair, headwear, hairstyle } = look;
  if (headwear === 'scarf') return [];
  const parts: Part[] = [{ shape: ball(0.163, 22), color: hair, at: [0, 0.142, 0.02], scale: [1.01, 1.01, 0.98] }];
  if (hairstyle === 'curls') return [...parts, ...curls(look)];
  if (headwear !== 'cap') {
    // A fringe that is combed to one side.
    parts.push(
      { shape: ball(0.09, 14), color: hair, at: [0.045, 0.247, -0.072], turn: [0.5, 0, -0.35], scale: [1.15, 0.5, 0.95] },
      { shape: ball(0.075, 14), color: hair, at: [-0.066, 0.25, -0.066], turn: [0.5, 0, 0.45], scale: [1, 0.5, 0.9] }
    );
  }
  if (hairstyle === 'tail') parts.push({ shape: ball(0.05, 12), color: hair, at: [0, 0.2, 0.17], scale: [1, 1, 0.9] });
  return parts;
}

/** Balls spread evenly over the back and the top of the head. Under a cap only the lower ones look out. */
function curls({ hair, headwear }: Look): Part[] {
  const parts: Part[] = [];
  const COUNT = 46;
  for (let i = 0; i < COUNT; i++) {
    const y = 1 - (i / (COUNT - 1)) * 1.45;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * 2.39996;
    const [x, z] = [Math.cos(angle) * ring, Math.sin(angle) * ring];
    const isFace = z < -0.35 && y < 0.62;
    const isUnderCap = headwear === 'cap' && y > 0.02;
    if (isFace || isUnderCap) continue;
    const size = 0.05 + (i % 3) * 0.006;
    parts.push({ shape: ball(size, 12), color: i % 2 ? hair : mixed(hair, '#6b4632', 0.22), at: [x * 0.158, 0.145 + y * 0.158, 0.012 + z * 0.156] });
  }
  return parts;
}

const HEADWEAR_PARTS: Readonly<Record<Look['headwear'], (look: Look) => Part[]>> = {
  cap: look => [
    { shape: new THREE.SphereGeometry(0.176, 26, 12, 0, Math.PI * 2, 0, Math.PI * 0.47), color: look.panel, at: [0, 0.162, 0.006] },
    { shape: rod(0.178, 0.18, 0.03, 26), color: look.jacket, at: [0, 0.17, 0.006] },
    { shape: ball(0.02, 8), color: look.trim, at: [0, 0.34, 0.006], scale: [1, 0.6, 1] },
    { shape: ball(0.128, 18), color: look.panel, at: [0, 0.178, -0.15], turn: [0.2, 0, 0], scale: [1.02, 0.1, 0.9] },
    { shape: box(0.07, 0.034, 0.02, 0.01), color: look.trim, at: [0, 0.214, -0.163], turn: [-0.3, 0, 0] }
  ],
  band: look => [
    { shape: rod(0.152, 0.168, 0.042, 32), color: look.trim, at: [0, 0.212, 0.012], turn: [0.06, 0, 0] },
    { shape: rod(0.1595, 0.1645, 0.013, 32), color: look.panel, at: [0, 0.212, 0.012], turn: [0.06, 0, 0] }
  ],
  // A sports scarf: a snug hood with an opening for the face, tucked into the collar.
  scarf: look => [
    { shape: new THREE.SphereGeometry(0.178, 28, 18, 0, Math.PI * 2, 0.87, Math.PI - 0.87).rotateX(-Math.PI / 2), color: look.panel, at: [0, 0.138, 0.012], scale: [0.98, 1.06, 1] },
    { shape: new THREE.TorusGeometry(0.136, 0.012, 8, 32), color: look.trim, at: [0, 0.138, -0.103], scale: [0.98, 1.06, 1] },
    { shape: rod(0.118, 0.158, 0.17, 24), color: look.panel, at: [0, -0.012, 0.01], scale: [1, 1, 0.86] },
    { shape: ball(0.1, 16), color: look.panel, at: [0, 0.012, 0.09], scale: [1.05, 1.1, 0.7] }
  ]
};

/** Hair that swings behind the head, from the point where it hangs. */
export function tailParts(look: Look): Part[] {
  if (look.hairstyle !== 'tail' || look.headwear === 'scarf') return [];
  return [
    { shape: new THREE.TorusGeometry(0.034, 0.015, 8, 14), color: look.trim, turn: [0.5, 0, 0], at: [0, -0.004, 0.012] },
    { shape: limb(0.044, 0.062, 0.13), color: look.hair, turn: [-0.42, 0, 0], at: [0, -0.005, 0.02] },
    { shape: limb(0.06, 0.018, 0.17), color: look.hair, turn: [-0.12, 0, 0], at: [0, -0.125, 0.075] }
  ];
}
export const TAIL_AT = [0, 0.205, 0.195] as const;
