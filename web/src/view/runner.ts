import * as THREE from 'three';
import { blend, cheering, ducking, greeting, jumping, running, stumbling, waiting, type BodyPose } from './poses';
import { matt } from './material';
import { ball, box, build, cut, limb, rod, type Part } from './shapes';

export interface Outfit {
  readonly skin: string;
  readonly hair: string;
  readonly jacket: string;
  readonly panel: string;
  readonly trousers: string;
  readonly shoes: string;
  readonly sole: string;
}

export const ARI: Outfit = {
  skin: '#b97f56',
  hair: '#2a1c17',
  jacket: '#f4ecd8',
  panel: '#12807a',
  trousers: '#17414a',
  shoes: '#c4f35c',
  sole: '#ffffff'
};

/** What the runner does. The rules of the run decide, the figure only follows. */
export interface Action {
  readonly kind: 'waiting' | 'running' | 'ducking' | 'jumping' | 'stumbling' | 'cheering' | 'greeting';
  /** Metres run, progress of the jump, or seconds. */
  readonly progress: number;
}

const THIGH = 0.41;
const SHIN = 0.41;
const ANKLE = 0.085;
const STRIDE = 3.1;
const JUMP_HEIGHT = 1.2;
const TORSO = 0.5;

/** A jointed athlete. The feet are placed on the ground in every picture, whatever the pose. */
export class Runner {
  readonly root = new THREE.Group();
  /** Where the feet are, for the shadow and the dust. */
  height = 0;
  /** Which way the runner looks. Zero is along the way, half a turn is towards the player. */
  facing = 0;
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly chest = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legs: Leg[];
  private readonly arms: Arm[];
  private readonly current: BodyPose = waiting(0);
  private readonly material = matt();

  constructor(outfit: Outfit) {
    this.root.add(this.body);
    this.body.add(this.hips);
    this.hips.add(this.mesh(hipParts(outfit)), this.chest);
    this.chest.position.y = 0.06;
    this.chest.add(this.jacket(outfit), this.head);
    this.head.position.y = TORSO + 0.02;
    this.head.add(this.mesh(headParts(outfit)));
    this.legs = [-1, 1].map(side => this.addLeg(side, outfit));
    this.arms = [-1, 1].map(side => this.addArm(side, outfit));
  }

  /** Steps in a second at a speed, for the sound and the dust. */
  static cycleOf(metres: number): number {
    return metres / STRIDE;
  }

  show(action: Action, tilt: number, seconds: number): void {
    const { kind, progress } = action;
    // Jumps and crouches have to be seen at once, everything else may flow.
    const speed = kind === 'jumping' ? 30 : kind === 'ducking' ? 24 : kind === 'stumbling' ? 34 : 16;
    blend(this.current, poseOf(kind, progress), 1 - Math.exp(-speed * seconds));
    this.height = kind === 'jumping' ? 4 * JUMP_HEIGHT * progress * (1 - progress) : 0;
    this.apply(tilt);
  }

  dispose(): void {
    this.root.traverse(node => {
      if (node instanceof THREE.Mesh) (node.geometry as THREE.BufferGeometry).dispose();
    });
    this.material.dispose();
  }

  private apply(tilt: number): void {
    const pose = this.current;
    this.body.rotation.set(pose.tip, 0, pose.roll - tilt * 0.24);
    this.root.rotation.y = this.facing - tilt * 0.32;
    this.chest.rotation.set(-pose.spine, pose.twist, -tilt * 0.14);
    this.hips.rotation.y = -pose.twist * 0.5;
    this.head.rotation.set(-pose.head, -pose.twist * 0.8, tilt * 0.3);
    const [left, right] = this.legs as [Leg, Leg];
    const lowest = Math.min(
      left.bend(pose.hipLeft, pose.kneeLeft, pose.footLeft),
      right.bend(pose.hipRight, pose.kneeRight, pose.footRight)
    );
    const [leftArm, rightArm] = this.arms as [Arm, Arm];
    leftArm.bend(pose.armLeft, pose.elbowLeft, pose.spread + pose.wave);
    rightArm.bend(pose.armRight, pose.elbowRight, pose.spread);
    // Somebody who sits has the hips on the ground and not the feet.
    const seat = Math.max(-lowest * Math.cos(pose.tip), 0.17);
    this.body.position.set(0, this.height + pose.lift, pose.back);
    this.hips.position.y = seat;
  }

  private mesh(parts: readonly Part[]): THREE.Mesh {
    const mesh = new THREE.Mesh(build(parts), this.material);
    mesh.castShadow = true;
    return mesh;
  }

  private jacket(outfit: Outfit): THREE.Mesh {
    return this.mesh([
      { shape: jacketShape(outfit), color: outfit.jacket },
      // A folded hood gives the back a shape of its own.
      { shape: new THREE.TorusGeometry(0.105, 0.048, 8, 18), color: outfit.panel, at: [0, TORSO - 0.045, 0.035], turn: [1.2, 0, 0], scale: [1, 1, 0.9] },
      { shape: ball(0.1), color: outfit.panel, at: [0, TORSO - 0.1, 0.115], scale: [1.05, 0.85, 0.42] },
      { shape: limb(0.05, 0.052, 0.1), color: outfit.skin, at: [0, TORSO + 0.05, 0] }
    ]);
  }

  private addLeg(side: number, outfit: Outfit): Leg {
    const hip = new THREE.Group();
    const knee = new THREE.Group();
    const foot = new THREE.Group();
    hip.position.set(side * 0.095, 0, 0);
    knee.position.y = -THIGH;
    foot.position.y = -SHIN;
    hip.add(this.mesh([{ shape: limb(0.1, 0.066, THIGH), color: outfit.trousers }]), knee);
    knee.add(
      this.mesh([
        { shape: limb(0.067, 0.046, SHIN * 0.72), color: outfit.trousers },
        { shape: limb(0.044, 0.036, SHIN * 0.98), color: outfit.skin },
        { shape: box(0.012, 0.26, 0.05, 0.005), color: outfit.panel, at: [side * 0.061, -0.13, 0] }
      ]),
      foot
    );
    foot.add(this.mesh(shoeParts(outfit)));
    this.hips.add(hip);
    return new Leg(hip, knee, foot);
  }

  private addArm(side: number, outfit: Outfit): Arm {
    const shoulder = new THREE.Group();
    const elbow = new THREE.Group();
    shoulder.position.set(side * 0.185, TORSO - 0.075, 0);
    elbow.position.y = -0.27;
    shoulder.add(this.mesh([{ shape: limb(0.072, 0.052, 0.27), color: side < 0 ? outfit.panel : outfit.jacket }]), elbow);
    const parts: Part[] = [
      { shape: limb(0.053, 0.043, 0.2), color: outfit.jacket },
      { shape: limb(0.034, 0.03, 0.24), color: outfit.skin },
      { shape: ball(0.048), color: outfit.skin, at: [0, -0.285, 0], scale: [0.8, 1.05, 1] },
      { shape: ball(0.02, 8), color: outfit.skin, at: [-side * 0.032, -0.265, -0.025] }
    ];
    if (side < 0) {
      parts.push({ shape: rod(0.042, 0.042, 0.035, 12), color: '#16282b', at: [0, -0.222, 0] });
      parts.push({ shape: box(0.018, 0.045, 0.045, 0.006), color: outfit.shoes, at: [side * 0.04, -0.222, 0] });
    }
    elbow.add(this.mesh(parts));
    this.chest.add(shoulder);
    return new Arm(shoulder, elbow, side);
  }
}

class Leg {
  constructor(
    private readonly hip: THREE.Group,
    private readonly knee: THREE.Group,
    private readonly foot: THREE.Group
  ) {}

  /** Returns how far below the hips the sole is. */
  bend(hip: number, knee: number, foot: number): number {
    this.hip.rotation.x = hip;
    this.knee.rotation.x = -knee;
    this.foot.rotation.x = foot;
    const sole = hip - knee + foot;
    const toe = Math.min(0, -Math.sin(-sole) * 0.13, Math.sin(-sole) * 0.05);
    return -THIGH * Math.cos(hip) - SHIN * Math.cos(hip - knee) - ANKLE * Math.max(0.3, Math.cos(sole)) + toe;
  }
}

class Arm {
  constructor(
    private readonly shoulder: THREE.Group,
    private readonly elbow: THREE.Group,
    private readonly side: number
  ) {}

  bend(angle: number, elbow: number, spread: number): void {
    this.shoulder.rotation.set(angle, 0, this.side * spread);
    this.elbow.rotation.x = elbow;
  }
}

function poseOf(kind: Action['kind'], progress: number): BodyPose {
  switch (kind) {
    case 'running':
      return running(progress / STRIDE);
    case 'ducking':
      return ducking(progress / STRIDE);
    case 'jumping':
      return jumping(progress);
    case 'stumbling':
      return stumbling(progress);
    case 'cheering':
      return cheering(progress);
    case 'greeting':
      return greeting(progress);
    case 'waiting':
      return waiting(progress);
  }
}

/** A loose jacket: narrow at the waist, wide at the shoulders, flat from front to back, with a diagonal panel. */
/** Half the width of the diagonal line on the jacket. */
const SASH = 0.02;
const acrossJacket = (x: number, y: number) => y - 0.24 + x * 1.05;

function jacketShape(outfit: Outfit): THREE.BufferGeometry {
  const outline = [
    [0.0001, -0.05],
    [0.12, -0.05],
    [0.158, -0.035],
    [0.163, 0.02],
    [0.15, 0.07],
    [0.156, 0.15],
    [0.178, 0.27],
    [0.196, 0.36],
    [0.19, 0.42],
    [0.15, 0.462],
    [0.09, 0.49],
    [0.0001, 0.5]
  ] as const;
  const smooth = new THREE.SplineCurve(outline.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(44);
  let shape: THREE.BufferGeometry = new THREE.LatheGeometry(smooth, 40).toNonIndexed();
  shape.scale(1, 1, 0.68);
  for (const line of [-SASH, SASH]) shape = cut(shape, (x, y) => acrossJacket(x, y) - line);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const base = new THREE.Color(outfit.jacket);
  const panel = new THREE.Color(outfit.panel);
  const trim = new THREE.Color(outfit.shoes);
  for (let i = 0; i < place.count; i += 3) {
    const x = (place.getX(i) + place.getX(i + 1) + place.getX(i + 2)) / 3;
    const y = (place.getY(i) + place.getY(i + 1) + place.getY(i + 2)) / 3;
    const across = acrossJacket(x, y);
    const color = Math.abs(across) < SASH ? trim : across < 0 ? panel : base;
    for (let k = 0; k < 3; k++) colors.set([color.r, color.g, color.b], (i + k) * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

const hipParts = (outfit: Outfit): Part[] => [
  { shape: ball(0.15), color: outfit.trousers, scale: [1.02, 0.72, 0.78], at: [0, 0.005, 0] }
];

const shoeParts = (outfit: Outfit): Part[] => [
  { shape: box(0.098, 0.035, 0.27, 0.017), color: outfit.sole, at: [0, -ANKLE + 0.018, -0.055] },
  { shape: ball(0.055), color: outfit.shoes, at: [0, -0.04, -0.105], scale: [0.88, 0.62, 1.45] },
  { shape: ball(0.055), color: outfit.shoes, at: [0, -0.02, 0.015], scale: [0.86, 1, 1.15] },
  { shape: box(0.1, 0.022, 0.05, 0.01), color: outfit.panel, at: [0, -0.03, 0.045] }
];

/** The face looks along the way, so from behind mostly the cap and the hair are seen. */
const headParts = (outfit: Outfit): Part[] => {
  const eyes = [-1, 1].flatMap((side): Part[] => [
    { shape: ball(0.03, 10), color: '#ffffff', at: [side * 0.056, 0.135, -0.132], scale: [0.95, 1.25, 0.5] },
    { shape: ball(0.018, 10), color: '#2a1c17', at: [side * 0.053, 0.133, -0.146], scale: [1, 1.25, 0.5] },
    { shape: box(0.05, 0.012, 0.016, 0.005), color: outfit.hair, at: [side * 0.057, 0.185, -0.143], turn: [0, 0, side * -0.12] },
    { shape: ball(0.032, 10), color: outfit.skin, at: [side * 0.152, 0.125, 0.005], scale: [0.45, 1, 0.8] }
  ]);
  return [
    { shape: ball(0.155, 22), color: outfit.skin, at: [0, 0.13, 0], scale: [0.98, 1.06, 0.98] },
    { shape: ball(0.02, 8), color: outfit.skin, at: [0, 0.105, -0.155] },
    { shape: box(0.05, 0.012, 0.014, 0.005), color: '#7c3b32', at: [0, 0.063, -0.142] },
    ...eyes,
    { shape: ball(0.16, 20), color: outfit.hair, at: [0, 0.135, 0.022], scale: [1.01, 1, 0.98] },
    // Cap with a lime button and a peak that points along the way.
    { shape: new THREE.SphereGeometry(0.172, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.47), color: outfit.panel, at: [0, 0.158, 0.006] },
    { shape: rod(0.174, 0.176, 0.03, 22), color: outfit.jacket, at: [0, 0.166, 0.006] },
    { shape: ball(0.02, 8), color: outfit.shoes, at: [0, 0.333, 0.006], scale: [1, 0.6, 1] },
    { shape: ball(0.125, 16), color: outfit.panel, at: [0, 0.168, -0.155], turn: [0.14, 0, 0], scale: [1.02, 0.1, 0.95] }
  ];
};
