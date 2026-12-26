import * as THREE from 'three';

/** Behind the runner during a run, and in front while somebody chooses. In a lesson the feet have to be seen too. */
export type View = 'run' | 'portrait' | 'lesson';

interface Shot {
  readonly at: readonly [number, number, number];
  readonly to: readonly [number, number, number];
  readonly angle: number;
  /** Which way the runner looks: zero is along the way. */
  readonly facing: number;
}

const RUN: Shot = { at: [0, 3.5, 5.7], to: [0, 1.35, -9], angle: 58, facing: 0 };
/** The menu covers the left, or the lower half of a narrow window. The runner stands in what is left. */
const WIDE: Shot = { at: [-0.7, 1.62, 3.9], to: [-1.05, 1.5, -6], angle: 44, facing: Math.PI - 0.18 };
const TALL: Shot = { at: [0.1, 1.5, 5.4], to: [0.25, -0.15, -4], angle: 52, facing: Math.PI };
const WIDE_LESSON: Shot = { at: [-0.85, 1.5, 4.9], to: [-1.3, 0.98, -6], angle: 44, facing: Math.PI - 0.12 };
const TALL_LESSON: Shot = { at: [0.1, 1.5, 7.6], to: [0.1, -3.4, -4], angle: 56, facing: Math.PI };
/** A narrow window still has to show all three lanes. */
const NARROW = { below: 1.2, angle: 78 };
/** How much further back the camera goes while the runner moves. */
const PULL = 0.35;
/** How much wider the view gets at the highest speed. More than this would bend the sides. */
const WIDER = 4;
const SPEED = 4.2;

/** Moves the camera from one view to the other, without shaking and without a cut. */
export class CameraWork {
  /** Turn of the runner that belongs to the view. */
  facing = 0;
  private view: View = 'portrait';
  /** Whether the still picture is that of a lesson. It stays so while the camera swings behind the runner. */
  private isLesson = false;
  /** From 0 in front of the runner to 1 behind. */
  private place = 0;
  private pull = 0;
  private wide = 0;
  private readonly target = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  show(view: View, isAtOnce: boolean): void {
    this.view = view;
    if (view !== 'run') this.isLesson = view === 'lesson';
    if (isAtOnce) this.place = view === 'run' ? 1 : 0;
  }

  /** Haste goes from 0 for a jog to 1 for the fastest sprint. It is null while the runner stands. */
  update(x: number, haste: number | null, isCalm: boolean, seconds: number): void {
    const { camera } = this;
    const goal = this.view === 'run' ? 1 : 0;
    this.place += (goal - this.place) * (1 - Math.exp(-SPEED * seconds));
    if (Math.abs(goal - this.place) < 0.002) this.place = goal;
    const moves = haste !== null && !isCalm;
    this.pull += ((moves ? 1 : 0) - this.pull) * (1 - Math.exp(-2.5 * seconds));
    this.wide += ((moves ? Math.min(Math.max(haste, 0), 1) : 0) * WIDER - this.wide) * (1 - Math.exp(-1.2 * seconds));

    const { aspect } = camera;
    const isTall = aspect < NARROW.below;
    const still = this.isLesson ? (isTall ? TALL_LESSON : WIDE_LESSON) : isTall ? TALL : WIDE;
    const share = this.place;
    const mix = (a: number, b: number) => a + (b - a) * share;
    // On its way the camera goes round the runner and not through.
    const round = Math.sin(share * Math.PI) * -2.4;
    camera.position.set(mix(still.at[0], RUN.at[0] + x * 0.62) + round, mix(still.at[1], RUN.at[1]), mix(still.at[2], RUN.at[2] + this.pull * PULL));
    this.target.set(mix(still.to[0], RUN.to[0] + x * 0.74), mix(still.to[1], RUN.to[1]), mix(still.to[2], RUN.to[2]));
    camera.lookAt(this.target);
    const angle = mix(still.angle, (isTall ? NARROW.angle : RUN.angle) + this.wide);
    if (Math.abs(camera.fov - angle) > 0.01) {
      camera.fov = angle;
      camera.updateProjectionMatrix();
    }
    this.facing = mix(still.facing, RUN.facing);
  }
}
