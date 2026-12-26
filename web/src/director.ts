import type { Game, Input } from './game/game';
import { randomSeed } from './game/game';
import type { Choices } from './game/store';
import type { Pose } from './motion/body';
import type { MotionFlow } from './motion/flow';
import { motionSettings } from './motion/settings';
import { SideCheck } from './motion/side-check';
import type { Ticket } from './online/ranked';
import { CameraError, type Camera } from './pose/camera';
import type { PoseTracker } from './pose/tracker';
import type { Awake } from './ui/awake';
import type { Presenter } from './ui/presenter';
import type { Stage } from './view/stage';

export interface Cast {
  readonly game: Game;
  readonly flow: MotionFlow;
  readonly camera: Camera;
  readonly tracker: PoseTracker;
  readonly stage: Stage;
  readonly screens: Presenter;
  readonly awake: Awake;
  readonly choices: Choices;
  /** The ticket of the challenge, while the player takes part in it. */
  readonly ticket: () => Ticket | null;
  /** Gets another ticket. False when there is none. */
  readonly renewTicket: (input: Input) => Promise<boolean>;
}

const clock = () => performance.now() / 1000;

/** Brings the player, the camera and a run together, and takes them apart again. */
export class Director {
  private isOpening = false;
  private readonly sides = new SideCheck();

  constructor(private readonly cast: Cast) {
    const { tracker, camera, screens } = cast;
    tracker.onState = state => {
      if (!this.isOpening || !camera.isOpen) return;
      if (state === 'failed') screens.problem('model');
      else if (state === 'ready') this.beginWithCamera();
    };
  }

  /** The way to a run with the camera, from asking for it to the measuring of the player. */
  async startCamera(): Promise<void> {
    const { game, flow, camera, tracker, screens, choices } = this.cast;
    game.quit();
    flow.setCamera(false);
    Object.assign(flow.settings, motionSettings(choices.sensitivity));
    this.isOpening = true;
    screens.waitForCamera();
    tracker.start();
    try {
      await camera.open(choices.camera);
    } catch (error) {
      this.isOpening = false;
      screens.problem(error instanceof CameraError ? error.problem : 'failed');
      return;
    }
    if (!camera.isOpen) return;
    if (tracker.state === 'ready') this.beginWithCamera();
    else if (tracker.state === 'failed') screens.problem('model');
    else screens.waitForModel();
  }

  playWithKeys(): void {
    const { tracker, camera, flow } = this.cast;
    this.isOpening = false;
    tracker.interruptLoading();
    camera.close();
    flow.setCamera(false);
    this.play('keyboard');
  }

  async playAgain(): Promise<void> {
    const { game, ticket, renewTicket } = this.cast;
    if (ticket() && !(await renewTicket(game.input))) return;
    this.play(game.input);
  }

  recalibrate(): void {
    const { camera, flow } = this.cast;
    if (!camera.isOpen) {
      void this.startCamera();
      return;
    }
    flow.recalibrate();
    this.expectSides();
  }

  /** Ends everything that has to do with a run and gives the camera back. */
  stop(): void {
    const { game, flow, camera, stage, awake } = this.cast;
    this.isOpening = false;
    game.quit();
    flow.setCamera(false);
    camera.close();
    stage.reset();
    stage.show('portrait');
    awake.release();
  }

  /** Watches whether left and right are the wrong way round. */
  see(pose: Pose): void {
    const { game, flow, screens } = this.cast;
    game.see(pose, clock());
    if (this.sides.see(flow)) screens.offerSwap(true);
  }

  private beginWithCamera(): void {
    const { flow, awake } = this.cast;
    this.isOpening = false;
    this.expectSides();
    flow.setCamera(true);
    this.play('camera');
    void awake.hold();
  }

  /** Everybody runs the same course in the challenge. */
  private play(input: Input): void {
    const { game, stage, ticket } = this.cast;
    stage.reset();
    game.play(ticket()?.seed ?? randomSeed(), input, clock());
  }

  private expectSides(): void {
    this.sides.restart();
    this.cast.screens.offerSwap(false);
  }
}
