import { Director } from './director';
import { Game, type GameEvent } from './game/game';
import { safeStorage, Store, type Choices } from './game/store';
import type { Pose } from './motion/body';
import { MotionFlow } from './motion/flow';
import { Challenge } from './online/challenge';
import { motionSettings } from './motion/settings';
import { Camera, type CameraName } from './pose/camera';
import { PoseTracker } from './pose/tracker';
import { Soundscape } from './sound/soundscape';
import { Awake } from './ui/awake';
import { Diagnostics } from './ui/diagnostics';
import { toggleFullScreen } from './ui/full-screen';
import { trackingOf } from './ui/hud';
import { listenToKeys } from './ui/keys';
import { Presenter } from './ui/presenter';
import { AdaptiveQuality } from './view/adaptive';
import { lookOf } from './view/characters/cast';
import { Feedback } from './view/feedback';
import { Stage } from './view/stage';
import { openWorld } from './view/worlds';
import { Traveller } from './view/worlds/traveller';

const clock = () => performance.now() / 1000;
/** Seconds without a player in front of the camera, on a screen that waits for their hands. */
const PATIENCE = 45;

/** Connects the camera, the game, the picture and the screens. */
export class App {
  readonly game: Game;
  readonly diagnostics: Diagnostics;
  readonly tracker: PoseTracker;
  private readonly store = new Store(safeStorage());
  private readonly camera: Camera;
  private readonly stage: Stage;
  private readonly feedback: Feedback;
  private readonly screens: Presenter;
  private readonly flow: MotionFlow;
  private readonly quality: AdaptiveQuality;
  private readonly challenge: Challenge;
  private readonly sound: Soundscape;
  private readonly awake = new Awake(() => this.camera.isOpen);
  private readonly director: Director;
  private pose: Pose | null = null;
  private lastDraw = 0;
  private cameras: readonly CameraName[] = [];
  private readonly traveller = new Traveller(openWorld, world => this.stage.setWorld(world));

  constructor(screen: HTMLElement, spoken: HTMLElement, canvas: HTMLCanvasElement, video: HTMLVideoElement) {
    const settings = motionSettings(this.choices.sensitivity);
    this.flow = new MotionFlow(settings);
    this.game = new Game(this.flow, settings);
    this.camera = new Camera(video);
    this.stage = new Stage(canvas, lookOf(this.choices));
    this.feedback = new Feedback(this.stage, (x, y) => this.screens.collect(x, y));
    this.quality = new AdaptiveQuality(({ quality, pixels }) => this.stage.setQuality(quality, pixels));
    const path = `${location.origin}${import.meta.env.BASE_URL}pose`;
    this.tracker = new PoseTracker(video, path, () => new Worker(new URL('./pose/worker.ts', import.meta.url), { type: 'module' }));
    this.diagnostics = new Diagnostics(this.game, this.tracker, this.stage);
    this.sound = new Soundscape(this.game, this.choices, () => new Worker(new URL('./sound/worker.ts', import.meta.url), { type: 'module' }));
    const { game } = this;
    this.screens = new Presenter(screen, spoken, this.diagnostics.root, video, game, this.choices, {
      start: () => this.director.startCamera(),
      train: () => this.director.train(),
      goOn: () => this.director.goOn(),
      keyboard: () => this.director.playWithKeys(),
      challenge: () => this.openChallenge(),
      settings: () => this.openSettings(),
      worlds: () => this.openWorlds(),
      runners: () => this.screens.runners(this.store.stamps.length, part => this.change(part)),
      home: () => this.goHome(),
      go: () => game.go(),
      skipPractice: () => game.flow.endPractice(),
      recalibrate: () => this.director.recalibrate(),
      swapSides: () => this.swapSides(),
      pause: () => game.pause(),
      resume: () => this.resume(),
      again: () => void this.director.playAgain(),
      openCamera: () => void this.director.openCamera(),
      practise: () => game.practise(),
      testMoves: () => this.director.testMoves(),
      choose: part => this.change(part),
      mute: () => this.mute()
    });
    this.challenge = new Challenge(safeStorage(), {
      text: () => this.screens.t,
      show: (name, content) => this.screens.show(name, content),
      home: () => this.goHome(),
      run: input => (input === 'camera' ? this.director.startCamera() : this.director.playWithKeys()),
      bodyDivision: () => (this.choices.jump === 'hands' ? 'motion_assisted' : 'motion')
    });
    this.director = new Director({
      game,
      flow: this.flow,
      camera: this.camera,
      tracker: this.tracker,
      stage: this.stage,
      screens: this.screens,
      awake: this.awake,
      choices: this.choices,
      ticket: () => this.challenge.ticket,
      renewTicket: input => this.challenge.prepare(input),
      finishSetup: () => this.change({ hasSetUp: true }),
      travel: world => this.traveller.to(world)
    });
    this.connect();
    listenToKeys(game, screen, {
      KeyF: () => toggleFullScreen(),
      KeyH: () => this.stage.hitboxes.toggle(this.choices.hasDiagnostics),
      KeyM: () => this.mute(),
      KeyP: () => this.rest(),
      Escape: () => this.rest()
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
    tracker.onPose = pose => {
      if (!camera.isOpen) return;
      this.pose = pose;
      this.director.see(pose);
    };
    game.onEvent = event => this.hear(event);
    window.addEventListener('resize', () => this.stage.resize());
    // Whoever leaves the full screen with Esc wants a break. The browser keeps that key for itself.
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) game.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) game.pause();
      else void this.awake.hold();
    });
  }

  /** What is heard and seen changes at once, the movements with the next measuring. */
  private apply(): void {
    const { choices, stage } = this;
    document.documentElement.classList.toggle('calm', choices.isCalm);
    this.traveller.to(this.director.world);
    stage.dress(lookOf(choices));
    stage.isCalm = stage.effects.isQuiet = choices.isCalm;
    this.sound.set(choices);
    this.quality.choose(choices.quality);
    this.diagnostics.root.hidden = !choices.hasDiagnostics;
    this.director.adopt();
  }

  private change(part: Partial<Choices>): void {
    Object.assign(this.choices, part);
    this.store.save();
    this.apply();
  }

  private mute(): void {
    this.change({ isMuted: !this.choices.isMuted });
    this.screens.showMuted();
  }

  private goHome(): void {
    this.director.stop();
    this.challenge.leave();
    this.screens.home(this.store, mode => this.change({ mode }));
  }

  private resume(): void {
    // Somebody who changes the settings in a pause is not ready to run.
    if (this.screens.name === 'paused') this.game.resume(clock());
  }

  /** One key pauses, goes on, and leaves the settings. */
  private rest(): void {
    if (this.screens.name === 'settings') this.closeSettings();
    else if (this.game.phase === 'paused') this.resume();
    else this.game.pause();
  }

  private openWorlds(): void {
    this.director.stop(this.screens.hands.isPressing);
    this.challenge.leave();
    this.screens.worlds(this.store, world => this.change({ world }));
  }

  private openChallenge(): void {
    this.director.stop();
    this.challenge.open();
  }

  /** Settings can be opened from the menu and from a run that rests. */
  private openSettings(): void {
    this.showSettings();
    // The browser may take a second to look for cameras, and nobody should wait for that.
    void Camera.list().then(cameras => {
      const isNew = JSON.stringify(cameras) !== JSON.stringify(this.cameras);
      this.cameras = cameras;
      if (isNew && this.screens.name === 'settings') this.showSettings();
    });
  }

  private showSettings(): void {
    const change = (part: Partial<Choices>) => {
      const { language } = this.choices;
      this.change(part);
      if (language === this.choices.language) return;
      this.screens.translate();
      this.showSettings();
    };
    this.screens.settings(this.cameras, change, () => this.closeSettings());
  }

  private closeSettings(): void {
    if (this.game.phase === 'paused') this.screens.pause();
    else this.goHome();
  }

  private swapSides(): void {
    this.change({ isMirrored: !this.choices.isMirrored });
    this.director.recalibrate();
  }

  private hear(event: GameEvent): void {
    const { game, screens } = this;
    this.feedback.hear(event, game.session?.run, clock());
    if (event.type === 'phase' && event.phase === 'countdown') this.quality.judgeAgain();
    if (event.type === 'move' && game.input === 'camera' && this.pose) {
      this.diagnostics.moved(event.command, this.pose.time);
    } else if (event.type === 'seen') {
      screens.seen(event.gesture);
    } else if (event.type === 'count') {
      screens.count(event.left);
    } else if (event.type === 'confirm') {
      if (game.phase === 'setup') game.go();
      else screens.hands.press();
    } else if (event.type === 'swipe') {
      screens.hands.step(event.side);
    } else if (event.type === 'missed') {
      screens.answer(false);
    } else if (event.type === 'cleared') {
      if (!event.wasHit && game.session?.mode === 'training') screens.answer(true);
    } else if (event.type === 'phase') {
      const note = game.isRunOver && game.session ? this.challenge.finish(game.session) : null;
      screens.changePhase(event.phase, event.before, this.store, note);
      if (event.phase === 'result' && (event.before !== 'crashed' || this.isProud)) this.feedback.celebrate(game.session?.run);
    }
    this.sound.hear(event, clock(), screens.earned);
  }

  private get isProud(): boolean {
    const { isRecord, stamp } = this.screens.earned;
    return isRecord || stamp !== null;
  }

  private draw(): void {
    requestAnimationFrame(() => this.draw());
    const now = clock();
    const { game } = this;
    game.update(now);
    // Nobody came back to choose, so the camera goes off.
    if (game.isBrowsing && game.unseenFor(now) > PATIENCE) this.goHome();
    const tracking = trackingOf(game, this.tracker, now);
    if (game.session) game.session.run.isHeldBack = tracking === 'slow';
    this.screens.update(this.pose, tracking);
    this.sound.update(this.director.world, this.screens.name, now);
    // Whoever has earned something gets up again and cheers.
    const crashedFor = game.phase === 'result' && this.isProud ? null : this.feedback.crashedFor(game.session?.run, now);
    const hasWon = game.isRunOver && crashedFor === null;
    const { demo } = this.screens;
    const { jump, steering: lanes } = this.choices;
    const scene = {
      // Whoever sets up the camera sees the place and not the beginning of the course.
      session: this.screens.name === 'setup' && game.phase === 'setup' ? null : game.session,
      crashedFor,
      isRunning: game.phase === 'playing',
      hasWon,
      demo: demo && { move: demo, jump, lanes }
    };
    this.stage.draw(scene, now);
    this.diagnostics.drawn(now);
    if (this.tracker.state !== 'loading') this.quality.add((now - this.lastDraw) * 1000);
    this.lastDraw = now;
  }
}
