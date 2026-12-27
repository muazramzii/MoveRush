import type { MotionSettings } from './settings';

/** Order of the points in a pose. Left and right are the player's own. */
export const Joint = {
  LeftShoulder: 0,
  RightShoulder: 1,
  LeftHip: 2,
  RightHip: 3,
  LeftKnee: 4,
  RightKnee: 5,
  LeftAnkle: 6,
  RightAnkle: 7,
  LeftWrist: 8,
  RightWrist: 9
} as const;
export type Joint = (typeof Joint)[keyof typeof Joint];
export const JOINTS = 10;

/** In heights of the picture from its middle. X grows to the player's right, y upwards. */
export interface Point {
  readonly x: number;
  readonly y: number;
  readonly confidence: number;
}

export interface Pose {
  /** Seconds, when the picture was taken. */
  readonly time: number;
  /** From the middle of the picture to its side. */
  readonly halfWidth: number;
  readonly points: readonly Point[];
}

export const at = (pose: Pose, joint: Joint): Point => pose.points[joint]!;

const sure = (pose: Pose, left: Joint, right: Joint) =>
  Math.min(at(pose, left).confidence, at(pose, right).confidence);

export const seesTorso = (pose: Pose, settings: MotionSettings) =>
  sure(pose, Joint.LeftShoulder, Joint.RightShoulder) >= settings.torsoConfidence &&
  sure(pose, Joint.LeftHip, Joint.RightHip) >= settings.torsoConfidence;

export const seesLegs = (pose: Pose, settings: MotionSettings, feet = settings.legConfidence) =>
  sure(pose, Joint.LeftKnee, Joint.RightKnee) >= settings.legConfidence &&
  sure(pose, Joint.LeftAnkle, Joint.RightAnkle) >= feet;

export const seesHands = (pose: Pose, settings: MotionSettings) =>
  sure(pose, Joint.LeftWrist, Joint.RightWrist) >= settings.handConfidence;

/** The few lengths of a pose that the movements need. */
export interface Posture {
  hipX: number;
  hipY: number;
  shoulderX: number;
  shoulderY: number;
  /** Height of the lower leg below the hips. A lifted knee shortens it. */
  leftLeg: number;
  rightLeg: number;
  leftFoot: number;
  rightFoot: number;
  leftFootX: number;
  rightFootX: number;
}
export const POSTURE_KEYS = [
  'hipX',
  'hipY',
  'shoulderX',
  'shoulderY',
  'leftLeg',
  'rightLeg',
  'leftFoot',
  'rightFoot',
  'leftFootX',
  'rightFootX'
] as const satisfies readonly (keyof Posture)[];

export function postureOf(pose: Pose): Posture {
  const middle = (left: Joint, right: Joint, axis: 'x' | 'y') => (at(pose, left)[axis] + at(pose, right)[axis]) / 2;
  const hipY = middle(Joint.LeftHip, Joint.RightHip, 'y');
  const leftFoot = at(pose, Joint.LeftAnkle).y;
  const rightFoot = at(pose, Joint.RightAnkle).y;
  return {
    hipX: middle(Joint.LeftHip, Joint.RightHip, 'x'),
    hipY,
    shoulderX: middle(Joint.LeftShoulder, Joint.RightShoulder, 'x'),
    shoulderY: middle(Joint.LeftShoulder, Joint.RightShoulder, 'y'),
    leftLeg: (at(pose, Joint.LeftKnee).y + leftFoot) / 2 - hipY,
    rightLeg: (at(pose, Joint.RightKnee).y + rightFoot) / 2 - hipY,
    leftFoot,
    rightFoot,
    leftFootX: at(pose, Joint.LeftAnkle).x,
    rightFootX: at(pose, Joint.RightAnkle).x
  };
}

/** Length of the upper body, the measure for everything else. */
export const torsoOf = (posture: Posture) =>
  Math.hypot(posture.shoulderX - posture.hipX, posture.shoulderY - posture.hipY);

/** What the calibration remembers of a player. */
export interface Baseline {
  readonly posture: Posture;
  readonly torso: number;
  readonly sideSway: number;
  readonly heightSway: number;
  readonly legSway: number;
  /** From the player to the nearer side of the picture, in upper bodies. */
  readonly sideRoom: number;
}

/** How a pose differs from the calibration, in upper bodies. */
export interface Signals {
  side: number;
  lean: number;
  rise: number;
  shoulderRise: number;
  feetRise: number;
  legLead: number;
  /** How far each foot stands beside its old place. */
  leftStep: number;
  rightStep: number;
}

export function compare(now: Posture, base: Baseline, heightShift: number): Signals {
  const { posture: normal, torso } = base;
  const left = now.leftFoot - normal.leftFoot;
  const right = now.rightFoot - normal.rightFoot;
  return {
    side: (now.shoulderX - normal.shoulderX) / torso,
    lean: (now.shoulderX - now.hipX - (normal.shoulderX - normal.hipX)) / torso,
    rise: (now.hipY - normal.hipY - heightShift) / torso,
    shoulderRise: (now.shoulderY - normal.shoulderY - heightShift) / torso,
    feetRise: (Math.min(left, right) - heightShift) / torso,
    legLead: (now.leftLeg - normal.leftLeg - (now.rightLeg - normal.rightLeg)) / torso,
    leftStep: (now.leftFootX - normal.leftFootX) / torso,
    rightStep: (now.rightFootX - normal.rightFootX) / torso
  };
}
