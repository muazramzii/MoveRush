import * as THREE from 'three';
import { chestParts, hipParts, lowerArmParts, shinParts, shoeParts, SIZES, thighParts, upperArmParts } from './characters/body';
import type { Look } from './characters/cast';
import { EYES_AT, eyeParts, headParts, TAIL_AT, tailParts } from './characters/head';
import { matt } from './material';
import { blend, cheering, ducking, greeting, jumping, raising, running, squatting, stumbling, waiting, type BodyPose } from './poses';
import { Spring } from './spring';
import { build, type Part } from './shapes';

/** What the runner does. The rules of the run decide, the figure only follows. */
export interface Action {
  readonly kind: 'waiting' | 'running' | 'ducking' | 'jumping' | 'stumbling' | 'cheering' | 'greeting' | 'raising' | 'squatting';
  /** Metres run, progress of the jump, or seconds. */
  readonly progress: number;
  /** From a jog at one to a sprint above it, or the share of a full jump. */
  readonly energy?: number;
  /** Metres behind the usual place. */
  readonly back?: number;
}

const { thigh, shin, ankle, torso, upperArm } = SIZES;
/** From the ankle to both ends of the shoe. */
const SOLE = { toe: 0.195, heel: 0.08 };
const STRIDE = 3.1;
const JUMP_HEIGHT = 1.2;
/** Heads are larger than real ones, so that the face and the cap are seen from the sofa. */
const HEAD = 1.2;
/** How fast a movement takes over from the one before. Whatever the player has to see at once is the fastest. */
const SPEED: Readonly<Record<Action['kind'], number>> = {
  jumping: 30,
  ducking: 24,
  stumbling: 34,
  running: 17,
  waiting: 10,
  cheering: 12,
  greeting: 10,
  raising: 9,
  squatting: 9
};
/** Speed with which the body stretches (above zero) or gives way when something begins or ends. */
const PUSH = { takeOff: 2.4, landing: -3.6, crouch: -1.4, rise: 1.6 };
/** How far the wind of a movement lifts the hair. */
const LIFT: Partial<Record<Action['kind'], number>> = { jumping: 0.9, running: 0.42, ducking: 0.15 };
const STILL = 0.05;
/** Seconds between two blinks, and for one of them. */
const BLINK = { every: 3.7, for: 0.13 };

/** A jointed athlete. The feet are placed on the ground in every picture, whatever the pose. */
export class Runner {
  readonly root = new THREE.Group();
  /** Where the feet are, for the shadow and the dust. */
  height = 0;
  /** Metres that the body stands behind its place. */
  get back(): number {
    return this.body.position.z;
  }

  /** Which way the runner looks. Zero is along the way, half a turn is towards the player. */
  facing = 0;
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly chest = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly eyes: THREE.Mesh;
  private readonly tail = new THREE.Group();
  private readonly legs: readonly [Leg, Leg];
  private readonly arms: readonly [Arm, Arm];
  private readonly current: BodyPose = waiting(0);
  private readonly material = matt();
  /** Presses the body together on a landing and stretches it in a jump. */
  private readonly squash = new Spring(210, 17);
  private readonly swing = new Spring(60, 7);
  private last: Action['kind'] = 'waiting';
  private time = 0;

  constructor(readonly look: Look) {
    const { height, shoulders } = look;
    this.root.add(this.body);
    this.body.scale.set(height * shoulders, height, height * shoulders);
    this.body.add(this.hips);
    this.hips.add(this.mesh(hipParts(look)), this.chest);
    this.chest.position.y = 0.06;
    this.chest.add(this.mesh(chestParts(look)), this.head);
    this.head.position.y = torso + 0.02;
    this.head.scale.setScalar(HEAD);
    this.eyes = this.mesh(eyeParts(look));
    this.eyes.position.y = EYES_AT;
    this.tail.position.set(...TAIL_AT);
    this.head.add(this.mesh(headParts(look)), this.eyes, this.tail);
    const tail = tailParts(look);
    if (tail.length > 0) this.tail.add(this.mesh(tail));
    this.legs = [this.addLeg(-1, look), this.addLeg(1, look)];
    this.arms = [this.addArm(-1, look), this.addArm(1, look)];
  }

  /** Steps in a second at a speed, for the sound and the dust. */
  static cycleOf(metres: number): number {
    return metres / STRIDE;
  }

  show(action: Action, tilt: number, seconds: number): void {
    const { kind, progress, energy = 1 } = action;
    this.time += seconds;
    blend(this.current, poseOf(action), 1 - Math.exp(-SPEED[kind] * seconds));
    this.height = kind === 'jumping' ? 4 * JUMP_HEIGHT * energy * progress * (1 - progress) : 0;
    this.feel(kind, tilt, seconds);
    this.apply(tilt);
    this.last = kind;
  }

  dispose(): void {
    this.root.traverse(node => {
      if (node instanceof THREE.Mesh) (node.geometry as THREE.BufferGeometry).dispose();
    });
    this.material.dispose();
  }

  /** What follows from the weight of the body: it gives way on the ground, and the hair arrives late. */
  private feel(kind: Action['kind'], tilt: number, seconds: number): void {
    const { last } = this;
    if (kind === 'jumping' && last !== 'jumping') this.squash.push(PUSH.takeOff);
    if (kind !== 'jumping' && last === 'jumping') this.squash.push(PUSH.landing);
    if (kind === 'ducking' && last !== 'ducking') this.squash.push(PUSH.crouch);
    if (kind === 'running' && last === 'ducking') this.squash.push(PUSH.rise);
    this.squash.follow(0, seconds);
    this.swing.follow((LIFT[kind] ?? STILL) + this.current.spine * 0.6 + Math.abs(tilt) * 0.2, seconds);
    const isBlinking = this.time % BLINK.every < BLINK.for;
    this.eyes.scale.y = isBlinking ? 0.12 : 1;
  }

  private apply(tilt: number): void {
    const pose = this.current;
    this.body.rotation.set(pose.tip, 0, pose.roll - tilt * 0.24);
    this.root.rotation.y = this.facing - tilt * 0.32;
    this.chest.rotation.set(-pose.spine, pose.twist, -tilt * 0.14);
    this.hips.rotation.set(0, -pose.twist * 0.5, pose.sway);
    this.head.rotation.set(-pose.head, -pose.twist * 0.8, tilt * 0.3 - pose.sway * 0.6);
    this.tail.rotation.set(-this.swing.value, 0, -pose.twist * 1.4 - tilt * 0.5);
    const give = Math.max(-0.16, Math.min(0.12, this.squash.value));
    // The knees take the weight of a landing, so the feet stay on the ground.
    const bend = Math.max(0, -give) * 2.6;
    const [left, right] = this.legs;
    const lowest = Math.min(
      left.bend(pose.hipLeft + bend, pose.kneeLeft + bend * 2, pose.footLeft + bend),
      right.bend(pose.hipRight + bend, pose.kneeRight + bend * 2, pose.footRight + bend)
    );
    const [leftArm, rightArm] = this.arms;
    leftArm.bend(pose.armLeft, pose.elbowLeft, pose.spread + pose.wave);
    rightArm.bend(pose.armRight, pose.elbowRight, pose.spread);
    this.chest.scale.set(1 - give * 0.5, 1 + give, 1 - give * 0.5);
    // Somebody who sits has the hips on the ground and not the feet.
    this.hips.position.y = Math.max(-lowest * Math.cos(pose.tip), 0.17);
    this.body.position.set(0, this.height + pose.lift, pose.back);
  }

  private mesh(parts: readonly Part[]): THREE.Mesh {
    const mesh = new THREE.Mesh(build(parts), this.material);
    mesh.castShadow = true;
    return mesh;
  }

  private addLeg(side: number, look: Look): Leg {
    const [hip, knee, foot] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
    hip.position.set(side * 0.095, 0, 0);
    knee.position.y = -thigh;
    foot.position.y = -shin;
    hip.add(this.mesh(thighParts(look)), knee);
    knee.add(this.mesh(shinParts(look)), foot);
    foot.add(this.mesh(shoeParts(look)));
    this.hips.add(hip);
    return new Leg(hip, knee, foot);
  }

  private addArm(side: number, look: Look): Arm {
    const [shoulder, elbow] = [new THREE.Group(), new THREE.Group()];
    shoulder.position.set(side * 0.185, torso - 0.075, 0);
    elbow.position.y = -upperArm;
    shoulder.add(this.mesh(upperArmParts(look, side)), elbow);
    elbow.add(this.mesh(lowerArmParts(look, side)));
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
    const tip = Math.min(SOLE.toe * Math.sin(sole), -SOLE.heel * Math.sin(sole));
    return -thigh * Math.cos(hip) - shin * Math.cos(hip - knee) - ankle * Math.cos(sole) + tip;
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

function poseOf({ kind, progress, energy, back }: Action): BodyPose {
  switch (kind) {
    case 'running':
      return running(progress / STRIDE, energy);
    case 'ducking':
      return ducking(progress / STRIDE);
    case 'jumping':
      return jumping(progress);
    case 'stumbling':
      return stumbling(progress);
    case 'cheering':
      return cheering(progress, back);
    case 'greeting':
      return greeting(progress);
    case 'raising':
      return raising(progress);
    case 'squatting':
      return squatting(progress);
    case 'waiting':
      return waiting(progress);
  }
}
