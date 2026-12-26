import { Game, randomSeed, type GameEvent } from './game/game';
import { safeStorage, Store, type Choices } from './game/store';
import type { Pose } from './motion/body';
import { MotionFlow } from './motion/flow';
import { Challenge } from './online/challenge';
import { motionSettings } from './motion/settings';
import { Camera, CameraError } from './pose/camera';
import { PoseTracker } from './pose/tracker';
import { Awake } from './ui/awake';
import { Diagnostics } from './ui/diagnostics';
import type { Tracking } from './ui/hud';
import { listenToKeys } from './ui/keys';
import { Presenter } from './ui/presenter';
import { AdaptiveQuality } from './view/adaptive';
import { laneX } from './view/scale';
import { Stage } from './view/stage';
import { openWorld, type WorldId } from './view/worlds';

const MOVES = ['', 'left', 'right', 'jump', 'duck'];
const SLOW_POSES = 14;
/** After so many leans to the wrong side, the camera is probably mirrored. */
const WRONG_SIDES = 2;

const clock = () => performance.now() / 1000;

/** Connects the camera, the game, the picture and the screens. */
export class App {
  readonly game: Game;
  readonly diagnostics: Diagnostics;
  readonly tracker: PoseTracker;
  private readonly store = new Store(safeStorage());
  private readonly camera: Camera;
  private readonly stage: Stage;
  private readonly screens: Presenter;
  private readonly flow: MotionFlow;
  private readonly quality: AdaptiveQuality;
  private readonly challenge: Challenge;
  private readonly awake = new Awake(() => this.camera.isOpen);
  private pose: Pose | null = null;
  private isOpening = false;
  private crashedAt = 0;
  private lastDraw = 0;
  private wrongSides = 0;
  private lastSide = 0;
  private world: WorldId | null = null;

  constructor(screen: HTMLElement, spoken: HTMLElement, canvas: HTMLCanvasElement, video: HTMLVideoElement) {
    const settings = motionSettings(this.choices.sensitivity);
    this.flow = new MotionFlow(settings);
    this.game = new Game(this.flow, settings);
    this.camera = new Camera(video);
    this.stage = new Stage(canvas);
    this.quality = new AdaptiveQuality(({ quality, pixels }) => this.stage.setQuality(quality, pixels));
    const path = `${location.origin}${import.meta.env.BASE_URL}pose`;
    this.tracker = new PoseTracker(video, path, () => new Worker(new URL('./pose/worker.ts', import.meta.url), { type: 'module' }));
    this.diagnostics = new Diagnostics(this.game, this.tracker, this.stage);
    const { game } = this;
    this.screens = new Presenter(screen, spoken, this.diagnostics.root, video, game, this.choices, {
      start: () => this.playForFun(() => void this.startCamera()),
      keyboard: () => this.playForFun(() => this.playWithKeys()),
      challenge: () => this.openChallenge(),
      settings: () => void this.openSettings(),
      home: () => this.goHome(),
      go: () => game.go(),
      skipPractice: () => game.flow.endPractice(),
      recalibrate: () => this.recalibrate(),
      swapSides: () => this.swapSides(),
      pause: () => game.pause(),
      resume: () => game.resume(clock()),
      again: () => void this.playAgain(),
      retryCamera: () => void this.startCamera()
    });
    this.challenge = new Challenge(safeStorage(), {
      text: () => this.screens.t,
      show: (name, content) => this.screens.show(name, content),
      home: () => this.goHome(),
      run: input => (input === 'camera' ? void this.startCamera() : this.playWithKeys()),
      bodyDivision: () => (this.choices.jump === 'hands' ? 'motion_assisted' : 'motion')
    });
    this.connect();
    listenToKeys(game, screen, () => {
      const { root } = this.stage.hitboxes;
      root.visible = this.choices.hasDiagnostics && !root.visible;
    });
    this.apply();
    this.goHome();
    requestAnimationFrame(() => this.draw());
  }

  private get choices(): Choices {
    return this.store.choices;
  }

  private connect(): void {
    const { camera, tracker, game } = this;
    camera.onPicture = time => {
      this.diagnostics.pictures.add(clock());
      tracker.offer(time);
    };
    camera.onEnd = () => this.flow.setCamera(false);
    tracker.onPose = pose => this.see(pose);
    tracker.onState = state => {
      if (!this.isOpening || !camera.isOpen) return;
      if (state === 'failed') this.screens.problem('model');
      else if (state === 'ready') this.beginWithCamera();
    };
    game.onEvent = event => this.hear(event);
    window.addEventListener('resize', () => this.stage.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) game.pause();
      else void this.awake.hold();
    });
  }

  /** The words and the picture change at once, the movements with the next measuring. */
  private apply(): void {
    const { choices, stage, flow } = this;
    document.documentElement.classList.toggle('calm', choices.isCalm);
    this.tracker.isMirrored = choices.isMirrored;
    if (choices.world !== this.world) stage.setWorld(openWorld(choices.world));
    this.world = choices.world;
    stage.isCalm = stage.effects.isQuiet = choices.isCalm;
    if (choices.quality === 'auto') this.quality.restart();
    else stage.setQuality(choices.quality);
    this.diagnostics.root.hidden = !choices.hasDiagnostics;
    this.game.isAlwaysRunning = choices.isAlwaysRunning;
    flow.jump = choices.jump;
    flow.lanes = choices.lanes;
  }

  private goHome(): void {
    this.stop();
    this.challenge.leave();
    this.screens.home(this.store.best);
  }

  private openChallenge(): void {
    this.stop();
    this.challenge.open();
  }

  private stop(): void {
    this.isOpening = false;
    this.game.quit();
    this.flow.setCamera(false);
    this.camera.close();
    this.stage.reset();
    this.awake.release();
  }

  private playForFun(play: () => void): void {
    this.challenge.leave();
    play();
  }

  /** Everybody runs the same course in the challenge. */
  private get seed(): number {
    return this.challenge.ticket?.seed ?? randomSeed();
  }

  private async openSettings(): Promise<void> {
    const cameras = await Camera.list().catch(() => []);
    const named = cameras.filter(camera => camera.label).map(camera => ({ id: camera.deviceId, name: camera.label }));
    this.screens.settings(named, part => {
      const { language } = this.choices;
      Object.assign(this.choices, part);
      this.store.save();
      this.apply();
      if (language === this.choices.language) return;
      this.screens.translate();
      void this.openSettings();
    });
  }

  private async startCamera(): Promise<void> {
    this.game.quit();
    this.flow.setCamera(false);
    Object.assign(this.flow.settings, motionSettings(this.choices.sensitivity));
    this.isOpening = true;
    this.screens.waitForCamera();
    this.tracker.start();
    try {
      await this.camera.open(this.choices.camera);
    } catch (error) {
      // The chosen camera may be gone. Any other one is better than none.
      if (error instanceof CameraError && error.problem === 'missing' && this.choices.camera) {
        this.choices.camera = '';
        await this.startCamera();
        return;
      }
      this.isOpening = false;
      this.screens.problem(error instanceof CameraError ? error.problem : 'failed');
      return;
    }
    if (!this.camera.isOpen) return;
    if (this.tracker.state === 'ready') this.beginWithCamera();
    else if (this.tracker.state === 'failed') this.screens.problem('model');
    else this.screens.waitForModel();
  }

  private beginWithCamera(): void {
    this.isOpening = false;
    this.expectSides();
    this.flow.setCamera(true);
    this.stage.reset();
    this.game.play(this.seed, 'camera', clock());
    void this.awake.hold();
  }

  private playWithKeys(): void {
    this.isOpening = false;
    this.camera.close();
    this.flow.setCamera(false);
    this.stage.reset();
    this.game.play(this.seed, 'keyboard', clock());
  }

  private async playAgain(): Promise<void> {
    const { game } = this;
    if (this.challenge.ticket && !(await this.challenge.prepare(game.input))) return;
    this.stage.reset();
    game.play(this.seed, game.input, clock());
  }

  private recalibrate(): void {
    if (!this.camera.isOpen) {
      void this.startCamera();
      return;
    }
    this.flow.recalibrate();
    this.expectSides();
  }

  private swapSides(): void {
    this.choices.isMirrored = !this.choices.isMirrored;
    this.store.save();
    this.tracker.isMirrored = this.choices.isMirrored;
    this.recalibrate();
  }

  private expectSides(): void {
    this.wrongSides = this.lastSide = 0;
    this.screens.offerSwap(false);
  }

  private see(pose: Pose): void {
    if (!this.camera.isOpen) return;
    this.pose = pose;
    this.game.see(pose, clock());
    const { side, stage, practised } = this.flow;
    if (side !== this.lastSide && side === 1 && stage === 'practice' && !practised.has('left')) {
      if (++this.wrongSides >= WRONG_SIDES) this.screens.offerSwap(true);
    }
    this.lastSide = side;
  }

  private hear(event: GameEvent): void {
    const { game, stage, screens } = this;
    const run = game.session?.run;
    const x = run ? laneX(run.lanePlace) : 0;
    if (event.type === 'move' && game.input === 'camera' && this.pose) {
      this.diagnostics.moved(MOVES[event.command] ?? '', this.pose.time);
    } else if (event.type === 'coins') {
      stage.effects.coin(x, run?.isAirborne ? 2 : 1);
    } else if (event.type === 'count') {
      screens.count(event.left);
    } else if (event.type === 'confirm') {
      if (game.phase === 'result') void this.playAgain();
      else if (game.phase === 'paused') game.resume(clock());
      else game.go();
    } else if (event.type === 'phase') {
      if (event.phase === 'crashed') {
        this.crashedAt = clock();
        stage.effects.crash(x);
      }
      const note = game.isRunOver && game.session ? this.challenge.finish(game.session) : null;
      screens.changePhase(event.phase, event.before, this.store, note);
    }
  }

  private draw(): void {
    requestAnimationFrame(() => this.draw());
    const now = clock();
    const { game } = this;
    game.update(now);
    this.screens.update(this.pose, this.tracking(now));
    const crashedFor = game.session?.run.isCrashed ? now - this.crashedAt : null;
    const hasWon = game.isRunOver && crashedFor === null;
    this.stage.draw({ session: game.session, crashedFor, isRunning: game.phase === 'playing', hasWon }, now);
    this.diagnostics.drawn(now);
    if (this.choices.quality === 'auto') this.quality.add((now - this.lastDraw) * 1000);
    this.lastDraw = now;
  }

  private tracking(now: number): Tracking {
    if (this.game.input === 'keyboard') return 'none';
    if (this.game.phase === 'lost') return 'lost';
    return this.tracker.rate.perSecond(now) < SLOW_POSES ? 'slow' : 'good';
  }
}
