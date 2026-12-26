/** Angles of the runner's joints in radians and shifts in metres. Forward and up are positive. */
export interface BodyPose {
  /** Tips the whole body backwards. */
  tip: number;
  roll: number;
  spine: number;
  twist: number;
  /** Tips the hips to the side of the free leg. */
  sway: number;
  head: number;
  hipLeft: number;
  hipRight: number;
  kneeLeft: number;
  kneeRight: number;
  footLeft: number;
  footRight: number;
  armLeft: number;
  armRight: number;
  elbowLeft: number;
  elbowRight: number;
  /** How far both arms stand off to the side. */
  spread: number;
  /** How much further the left arm stands off. */
  wave: number;
  /** Above the ground on which the lower foot stands. */
  lift: number;
  /** Metres behind the place on the track. */
  back: number;
}

export const KEYS = [
  'tip',
  'roll',
  'spine',
  'twist',
  'sway',
  'head',
  'hipLeft',
  'hipRight',
  'kneeLeft',
  'kneeRight',
  'footLeft',
  'footRight',
  'armLeft',
  'armRight',
  'elbowLeft',
  'elbowRight',
  'spread',
  'wave',
  'lift',
  'back'
] as const satisfies readonly (keyof BodyPose)[];

const TURN = Math.PI * 2;

/**
 * The step at a point of the cycle: left foot forward at a quarter, right foot forward at three quarters.
 * The knee folds under the body on its way forward and opens before the foot comes down.
 */
export function running(cycle: number, energy = 1): BodyPose {
  const angle = cycle * TURN;
  const leg = (shift: number) => {
    const swing = Math.sin(angle + shift);
    const passing = Math.max(0, Math.cos(angle + shift));
    const behind = Math.max(0, -swing);
    return {
      hip: 0.27 + swing * 0.8 * energy,
      knee: 0.22 + passing ** 1.4 * 1.55 * energy + behind * 0.4,
      foot: -0.08 + Math.max(0, swing) * 0.3 - behind * 0.62 * energy
    };
  };
  const left = leg(0);
  const right = leg(Math.PI);
  const swing = Math.sin(angle);
  const flight = Math.max(0, Math.cos(angle * 2 + 0.5));
  return {
    tip: 0,
    roll: 0,
    spine: 0.13 + 0.08 * energy + 0.035 * Math.cos(angle * 2),
    twist: swing * 0.24 * energy,
    sway: Math.cos(angle) * 0.07 * energy,
    head: -0.12 - 0.03 * Math.cos(angle * 2 + 0.6),
    hipLeft: left.hip,
    hipRight: right.hip,
    kneeLeft: left.knee,
    kneeRight: right.knee,
    footLeft: left.foot,
    footRight: right.foot,
    armLeft: -swing * 0.95 * energy - 0.08,
    armRight: swing * 0.95 * energy - 0.08,
    elbowLeft: 1.55 - swing * 0.38,
    elbowRight: 1.55 + swing * 0.38,
    spread: 0.19,
    wave: 0,
    lift: flight * 0.085 * energy,
    back: 0
  };
}

/** Runs on with bent legs and the chest over the knees. */
export function ducking(cycle: number): BodyPose {
  const swing = Math.sin(cycle * TURN);
  return {
    ...running(cycle, 0.4),
    spine: 1.12,
    twist: swing * 0.12,
    sway: 0,
    head: -0.78,
    hipLeft: 1.6 + swing * 0.26,
    hipRight: 1.6 - swing * 0.26,
    kneeLeft: 2.3 - swing * 0.18,
    kneeRight: 2.3 + swing * 0.18,
    footLeft: 0.62,
    footRight: 0.62,
    armLeft: 0.5 - swing * 0.35,
    armRight: 0.5 + swing * 0.35,
    elbowLeft: 1.5,
    elbowRight: 1.5,
    spread: 0.3,
    lift: 0
  };
}

/** From the take-off at zero to the landing at one: arms up and one knee first, tucked at the top, legs out to land. */
export function jumping(progress: number): BodyPose {
  const tuck = Math.sin(Math.min(1, progress * 1.12) * Math.PI);
  const reach = Math.max(0, 1 - progress * 3.2);
  const land = Math.max(0, (progress - 0.68) / 0.32);
  return {
    tip: 0,
    roll: 0,
    spine: 0.08 + tuck * 0.3,
    twist: 0,
    sway: 0,
    head: -0.1 - tuck * 0.08,
    hipLeft: 0.5 + tuck * 1.2 - land * 0.1,
    hipRight: -0.35 * reach + tuck * 1.1 + land * 0.35,
    kneeLeft: 0.5 + tuck * 1.35 - land * 0.25,
    kneeRight: 0.25 + tuck * 1.75 - land * 0.1,
    footLeft: -0.3 + land * 0.35,
    footRight: -0.65 * reach - 0.3 + land * 0.35,
    armLeft: 2.5 * reach + 0.9 * tuck + 0.3 * land,
    armRight: 2.7 * reach + 0.7 * tuck + 0.3 * land,
    elbowLeft: 0.75 + land * 0.5,
    elbowRight: 0.75 + land * 0.5,
    spread: 0.35 + tuck * 0.55,
    wave: 0,
    lift: 0,
    back: 0
  };
}

/** Light on the toes, ready to go. */
export function waiting(time: number): BodyPose {
  const breath = Math.sin(time * 2.6);
  return {
    tip: 0,
    roll: 0.02 * Math.sin(time * 1.3),
    spine: 0.1 + breath * 0.02,
    twist: 0.06 * Math.sin(time * 1.3),
    sway: 0.03 * Math.sin(time * 1.3),
    head: -0.04 - breath * 0.02,
    hipLeft: 0.24 + breath * 0.03,
    hipRight: 0.12 + breath * 0.03,
    kneeLeft: 0.36 + breath * 0.06,
    kneeRight: 0.3 + breath * 0.06,
    footLeft: 0.12,
    footRight: 0.18,
    armLeft: 0.12,
    armRight: 0.12,
    elbowLeft: 1.25 + breath * 0.05,
    elbowRight: 1.25 + breath * 0.05,
    spread: 0.2,
    wave: 0,
    lift: 0,
    back: 0
  };
}

/** Every few seconds the runner waves at whoever stands in front of the screen. */
export function greeting(time: number): BodyPose {
  const WAIT = 7;
  const now = time % WAIT;
  const rise = Math.min(1, now / 0.45) * Math.min(1, Math.max(0, 2.6 - now) / 0.5);
  const wave = rise * rise * (3 - 2 * rise);
  const still = waiting(time);
  const shift = Math.sin(time * 0.9);
  return {
    ...still,
    roll: 0.025 * shift,
    twist: still.twist + wave * 0.1,
    head: still.head + wave * 0.05,
    armLeft: 0.08 + wave * 2.6,
    elbowLeft: 0.4 + wave * 0.35,
    wave: wave * (0.3 + Math.sin(time * 9.5) * 0.26),
    armRight: 0.06,
    elbowRight: 0.4,
    spread: 0.14
  };
}

/** Metres behind the obstacle where a hit ends. Whoever gets up there stands clear of it. */
export const CLEAR = 1.4;

/** Bumps into something, hops back and sits down. Playful, and nobody is hurt. */
export function stumbling(time: number): BodyPose {
  const fall = Math.min(1, time / 0.42);
  const ease = fall * fall * (3 - 2 * fall);
  const wobble = Math.exp(-time * 3) * Math.sin(time * 17);
  return {
    tip: ease * 0.32,
    roll: wobble * 0.14,
    spine: 0.12 + ease * 0.16 + wobble * 0.1,
    twist: wobble * 0.2,
    sway: 0,
    head: 0.1 + ease * 0.22 + wobble * 0.15,
    hipLeft: 0.3 + ease * 1.5,
    hipRight: 0.2 + ease * 1.38,
    kneeLeft: 0.3 + ease * 0.75,
    kneeRight: 0.4 + ease * 1.05,
    footLeft: 0.1,
    footRight: 0.1,
    armLeft: 2.4 * (1 - ease) - 0.75 * ease,
    armRight: 2.2 * (1 - ease) - 0.75 * ease,
    elbowLeft: 0.4,
    elbowRight: 0.4,
    spread: 0.75 - ease * 0.3,
    wave: 0,
    lift: Math.sin(fall * Math.PI) * 0.28,
    back: 0.35 + ease * (CLEAR - 0.35)
  };
}

/** Arms up, on the spot or behind the obstacle that ended the run. */
export function cheering(time: number, back = 0): BodyPose {
  const bounce = Math.abs(Math.sin(time * 5));
  return {
    ...waiting(time),
    spine: 0,
    head: 0.16,
    armLeft: 2.85 + bounce * 0.15,
    armRight: 2.85 - bounce * 0.15,
    elbowLeft: 0.35,
    elbowRight: 0.35,
    spread: 0.4,
    lift: bounce * 0.13,
    back
  };
}

/** Both hands above the head, held still. */
export function raising(time: number): BodyPose {
  return { ...waiting(time), spine: 0.02, head: 0.06, armLeft: 2.9, armRight: 2.9, elbowLeft: 0.2, elbowRight: 0.2, spread: 0.28 };
}

/** Low on the spot, with the back upright and the hands in front for the balance. */
export function squatting(time: number): BodyPose {
  return {
    ...waiting(time),
    roll: 0,
    spine: 0.62,
    twist: 0,
    sway: 0,
    head: -0.42,
    hipLeft: 1.5,
    hipRight: 1.5,
    kneeLeft: 2,
    kneeRight: 2,
    footLeft: 0.5,
    footRight: 0.5,
    armLeft: 1.7,
    armRight: 1.7,
    elbowLeft: 0.5,
    elbowRight: 0.5,
    spread: 0.12
  };
}

/** Moves a pose towards another. A share of one takes it over. */
export function blend(from: BodyPose, to: BodyPose, share: number): void {
  for (const key of KEYS) from[key] += (to[key] - from[key]) * share;
}
