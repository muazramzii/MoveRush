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
import type { Mode } from './sim/modes';
import type { Awake } from './ui/awake';
import type { Presenter } from './ui/presenter';
import type { Stage } from './view/stage';
import type { WorldId } from './view/worlds/plan';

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
  /** Remembers that the player knows where to stand and how to move. */
  readonly finishSetup: () => void;
  /** Shows the world that belongs to the next run. */
  readonly travel: (world: WorldId) => void;
}

const clock = () => performance.now() / 1000;

/** Everybody learns in the village, where the way is wide and quiet. */
const SCHOOL: WorldId = 'kampung';

/** Brings the player, the camera and a run together, and takes them apart again. */
export class Director {
  private isOpening = false;
  private isTraining = false;
  private readonly sides = new SideCheck();

  constructor(private readonly cast: Cast) {
    const { tracker, camera, screens } = cast;
    tracker.onState = state => {
      if (!this.isOpening || !camera.isOpen) return;
      if (state === 'failed') screens.problem('model');
      else if (state === 'ready') this.beginWithCamera();
    };
  }

  /** Where the next or the present run takes place. */
  get world(): WorldId {
    return this.isTraining ? SCHOOL : this.cast.choices.world;
  }

  /** Teaches the movements on a course that forgives. */
  train(): void {
    this.isTraining = true;
    this.cast.travel(this.world);
    this.startCamera();
  }

  /** Leaves the training for a real run, with the player measured as they are. */
  goOn(): void {
    this.isTraining = false;
    void this.playAgain();
  }

  /** Takes over how the player wants to move. In the middle of a run it would change what the run is worth. */
  adopt(): void {
    const { game, flow, tracker, camera, choices } = this.cast;
    if (game.session && game.phase !== 'setup' && !game.isRunOver) return;
    flow.adjust(motionSettings(choices.sensitivity));
    flow.jump = choices.jump;
    flow.lanes = choices.steering;
    game.isAlwaysRunning = choices.isAlwaysRunning;
    if (tracker.isMirrored === choices.isMirrored) return;
    tracker.isMirrored = choices.isMirrored;
    // The player was measured the other way round.
    if (camera.isOpen) flow.recalibrate();
  }

  /** The way to a run with the camera. Whoever is new here first hears where to stand. */
  startCamera(): void {
    const { screens, choices, flow, camera } = this.cast;
    // Somebody who came here by hand was measured a moment ago.
    if (camera.isOpen && flow.stage === 'ready') {
      this.play('camera');
      return;
    }
    flow.wantsPractice = !choices.hasSetUp;
    if (choices.hasSetUp) void this.openCamera();
    else screens.prepare();
  }

  /** Opens the camera only to try the movements, for example with another sensitivity. */
  testMoves(): void {
    this.cast.flow.beginPractice();
    void this.openCamera();
  }

  /** From asking for the camera to the measuring of the player. */
  async openCamera(): Promise<void> {
    const { game, flow, camera, tracker, screens, choices } = this.cast;
    game.quit();
    flow.setCamera(false);
    this.adopt();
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
    const { game, camera, choices, ticket, renewTicket } = this.cast;
    if (ticket() && !(await renewTicket(game.input))) return;
    const isOtherCamera = game.input === 'camera' && choices.camera !== '' && camera.deviceId !== choices.camera;
    if (isOtherCamera) {
      void this.openCamera();
      return;
    }
    this.play(game.input);
  }

  recalibrate(): void {
    const { camera, flow } = this.cast;
    if (!camera.isOpen) {
      void this.openCamera();
      return;
    }
    flow.recalibrate();
    this.expectSides();
  }

  /** Ends everything that has to do with a run. The camera stays on only for somebody who goes on by hand. */
  stop(keepsCamera = false): void {
    const { game, flow, camera, stage, awake, travel } = this.cast;
    this.isOpening = this.isTraining = false;
    travel(this.world);
    game.quit();
    stage.reset();
    stage.show('portrait');
    if (keepsCamera) {
      game.browse(clock());
      return;
    }
    flow.setCamera(false);
    camera.close();
    awake.release();
  }

  /** Watches whether left and right are the wrong way round. */
  see(pose: Pose): void {
    const { game, flow, screens, choices, finishSetup } = this.cast;
    game.see(pose, clock());
    if (flow.stage === 'ready' && !choices.hasSetUp) finishSetup();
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
    const { game, stage, choices, ticket, travel } = this.cast;
    const mode: Mode = ticket() ? 'ranked' : this.isTraining ? 'training' : choices.mode;
    // The run before is over here, so its settings are free to change.
    game.quit();
    this.adopt();
    travel(this.world);
    stage.reset();
    game.play(ticket()?.seed ?? randomSeed(), input, clock(), mode);
  }

  private expectSides(): void {
    this.sides.restart();
    this.cast.screens.offerSwap(false);
  }
}
