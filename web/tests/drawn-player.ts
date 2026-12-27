import { JOINTS, type Point, type Pose } from '../src/motion/body';

/** Length of the drawn upper body in heights of the picture. */
export const TORSO = 0.25;
/** Upper bodies per second squared, for one of half a metre. */
const GRAVITY = 19.6;
const HIPS = 0.02;
const KNEES = -0.19;
const FEET = -0.4;
/** From the shoulder to the wrist, in upper bodies. */
const ARM = 1.08;

export type Curve = (time: number) => number;
type Pair = (time: number) => readonly [number, number];
export type Spot = readonly [x: number, y: number];

export const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export const pulse =
  (start: number, hold: number, amount: number, ramp = 0.2): Curve =>
  time =>
    amount * (smooth((time - start) / ramp) - smooth((time - start - ramp - hold) / ramp));

export const sum =
  (...curves: Curve[]): Curve =>
  time =>
    curves.reduce((total, curve) => total + curve(time), 0);

/** Knees bend, feet leave the floor, flight, landing on bent knees. */
export function hop(takeOff: number, height: number, bend = 0.25, landing = 0.25): Pair {
  const flight = 2 * Math.sqrt((2 * height) / GRAVITY);
  const speed = (GRAVITY * flight) / 2;
  const before = pulse(takeOff - 0.35, 0.05, bend, 0.15);
  const after = pulse(takeOff + flight, 0.02, landing, 0.12);
  return time => {
    const air = time - takeOff;
    const flies = air > 0 && air < flight;
    const up = flies ? speed * air - (GRAVITY * air * air) / 2 : 0;
    return [up - (flies ? 0 : before(time) + after(time)), up];
  };
}

/** A hand that hangs down. */
export const HIP: Spot = [0.5, -0.05];
type Stop = readonly [seconds: number, x: number, y: number];

/** A hand on its way from place to place. Times are seconds after the one before. */
export function path(start: number, ...stops: Stop[]): (time: number) => Spot {
  return time => {
    let [x, y] = [stops[0]![1], stops[0]![2]];
    let from = start;
    for (const [seconds, nextX, nextY] of stops) {
      const share = seconds === 0 ? 1 : smooth((time - from) / seconds);
      x += (nextX - x) * share;
      y += (nextY - y) * share;
      from += seconds;
    }
    return [x, y];
  };
}

/** Lifts the right hand to one side, swipes, waits and lets it hang down again. */
export const swipe = (start: number, side: 1 | -1, seconds: number, wide = 1) => {
  const [near, far] = [-0.15, 1.05 + 0.2 * wide];
  const [from, to] = side > 0 ? [near, far] : [far, near];
  return path(start, [0, ...HIP], [0.4, from, 0.75], [0.1, from, 0.75], [seconds, to, 0.85], [0.15, to, 0.85], [0.4, ...HIP]);
};

/** Repeatable numbers from zero to one. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** A player made of curves over time. The same movements as SyntheticPlayer in the C# tests. */
export class DrawnPlayer {
  lean: Curve = () => 0;
  walk: Curve = () => 0;
  /** How far each foot is ahead of the body or behind it, to the side. */
  feet: Pair = () => [0, 0];
  squat: Curve = () => 0;
  hops: Pair[] = [];
  legs: Pair = () => [0, 0];
  arms: Pair = () => [0, 0];
  /** Places of the wrists beside the shoulders and above the hips, for hands that do something else. */
  hands: (time: number) => readonly [Spot | null, Spot | null] = () => [null, null];
  bounce: Curve = () => 0;
  isHidden: (time: number) => boolean = () => false;
  areLegsHidden: (time: number) => boolean = () => false;
  noise = 0.003;
  scale = 1;
  facing = 1;
  private readonly next: () => number;
  private firstStep = 0;
  private stepTime = 0.5;

  constructor(seed = 1) {
    this.next = random(seed);
  }

  march(start: number, stop: number, stepsPerMinute: number, lift = 0.3, bounce = 0.05): this {
    const turn = (Math.PI * stepsPerMinute) / 60;
    this.stepTime = 60 / stepsPerMinute;
    this.firstStep = start;
    const swing = (time: number) => (time < start || time > stop ? 0 : Math.sin((time - start) * turn));
    this.legs = time => [Math.max(0, swing(time)) * lift, Math.max(0, -swing(time)) * lift];
    this.bounce = time => Math.abs(swing(time)) * bounce;
    return this;
  }

  /** Steps to the side: first the foot on that side, then the other, with the body in between. */
  stepTo(start: number, by: number, seconds = 0.45): this {
    const { walk, feet } = this;
    const part = (from: number, to: number) => (time: number) => by * smooth((time - start - from * seconds) / ((to - from) * seconds));
    const [first, second, body] = [part(0, 0.55), part(0.45, 1), part(0.05, 0.95)];
    this.walk = time => walk(time) + body(time);
    this.feet = time => {
      const [left, right] = feet(time);
      const ahead = first(time) - body(time);
      const behind = second(time) - body(time);
      return by < 0 ? [left + ahead, right + behind] : [left + behind, right + ahead];
    };
    return this;
  }

  /** Finishes the step, stands on both feet until a time and marches on. */
  stand(from: number, to: number): void {
    const { legs, bounce, firstStep, stepTime } = this;
    const end = firstStep + Math.ceil((from - firstStep) / stepTime) * stepTime;
    const skipped = to - end;
    this.legs = time => (time < end ? legs(time) : time < to ? [0, 0] : legs(time - skipped));
    this.bounce = time => (time < end ? bounce(time) : time < to ? 0 : bounce(time - skipped));
    this.firstStep = to;
  }

  pose(time: number): Pose {
    const points: Point[] = [];
    const hopHips = this.hops.reduce((total, jump) => total + jump(time)[0], 0);
    const hopFeet = this.hops.reduce((total, jump) => total + jump(time)[1], 0);
    const [leftLeg, rightLeg] = this.legs(time);
    const bounce = this.bounce(time);
    const squat = this.squat(time);
    const walk = this.walk(time);
    const lean = this.lean(time);
    const hips = hopHips + bounce - squat;
    const upper = this.isHidden(time) ? 0.1 : 0.95;
    const lower = this.isHidden(time) || this.areLegsHidden(time) ? 0.1 : 0.9;
    const put = (x: number, y: number, right: number, up: number, confidence: number) =>
      points.push({
        x: (x * this.facing + right * TORSO) * this.scale + this.error(),
        y: (y + up * TORSO) * this.scale + this.error(),
        confidence
      });
    put(-0.09, HIPS + TORSO, walk + lean, hips, upper);
    put(0.09, HIPS + TORSO, walk + lean, hips, upper);
    put(-0.05, HIPS, walk + lean * 0.3, hips, upper);
    put(0.05, HIPS, walk + lean * 0.3, hips, upper);
    const knees = hopFeet + bounce * 0.5 - squat * 0.4;
    const feet = hopFeet + bounce * 0.4;
    const [leftFoot, rightFoot] = this.feet(time);
    put(-0.05, KNEES, walk + leftFoot * 0.6, knees + leftLeg, lower);
    put(0.05, KNEES, walk + rightFoot * 0.6, knees + rightLeg, lower);
    put(-0.05, FEET, walk + leftFoot, feet + leftLeg, lower);
    put(0.05, FEET, walk + rightFoot, feet + rightLeg, lower);
    const [leftArm, rightArm] = this.arms(time);
    const [leftOut, leftUp] = reach(leftArm);
    const [rightOut, rightUp] = reach(rightArm);
    const [left, right] = this.hands(time);
    if (left) put(0, HIPS, walk + lean + left[0], hips + left[1], upper);
    else put(-0.09, HIPS + TORSO, walk + lean - leftOut, hips + leftUp, upper);
    if (right) put(0, HIPS, walk + lean + right[0], hips + right[1], upper);
    else put(0.09, HIPS + TORSO, walk + lean + rightOut, hips + rightUp, upper);
    if (points.length !== JOINTS) throw new Error('A joint is missing.');
    return { time, halfWidth: 8 / 9, points };
  }

  /** Close to normally spread, with a bounded worst case. */
  private error(): number {
    return this.noise * (this.next() + this.next() + this.next() - 1.5) * 2;
  }
}

function reach(raised: number): readonly [number, number] {
  const angle = Math.PI * raised;
  return [0.14 + 1.05 * Math.sin(angle), -ARM * Math.cos(angle)];
}
