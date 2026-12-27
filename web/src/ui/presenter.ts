import type { Game } from '../game/game';
import { cueOf, type CueCommand } from '../game/cue';
import { NOTHING, type Choices, type Finish, type Store } from '../game/store';
import type { PracticeMove } from '../motion/flow';
import type { Pose } from '../motion/body';
import type { Gesture } from '../motion/interpreter';
import type { CameraName, CameraProblem } from '../pose/camera';
import type { OpenMode } from '../sim/modes';
import { Command } from '../sim/rules';
import type { Run } from '../sim/run';
import type { LookChoice } from '../view/characters/cast';
import type { WorldId } from '../view/worlds/plan';
import { el, placeIn, showMute } from './dom';
import { HandMenu } from './hand-menu';
import { Hud, type Tracking } from './hud';
import { Preview } from './preview';
import { homeScreen, worldScreen } from './home-screen';
import { runnerScreen } from './runner-screen';
import { resultScreen, titleOf } from './result-screen';
import { lostScreen, moveName, pauseScreen, type Wishes } from './screens';
import { SetupScreen } from './setup-screen';
import { settingsScreen } from './settings-screen';
import { LANGUAGES, type Strings } from './strings';

/** A camera that has just started always looks slow. */
const SLOW_SECONDS = 3;
/** How long somebody may take to stand upright before the game asks for it. */
const STAND_SECONDS = 0.6;
const NOTICE_MS = 1600;
/** Screens whose buttons can be pressed by hand. */
const BY_HAND = ['paused', 'result', 'worlds'];
const UNSEEN_SECONDS = 1;
/** Height of the picture in the corner, which is drawn while everything else moves too. */
const SMALL = 270;

const MOVES: Record<CueCommand, { readonly body: PracticeMove; readonly key: 'left' | 'right' | 'jump' | 'duck' }> = {
  [Command.Left]: { body: 'left', key: 'left' },
  [Command.Right]: { body: 'right', key: 'right' },
  [Command.Jump]: { body: 'jump', key: 'jump' },
  [Command.Duck]: { body: 'crouch', key: 'duck' }
};

/** Decides which screen is shown. It follows the game and never changes it. */
export class Presenter {
  private hud!: Hud;
  private setup!: SetupScreen;
  hands!: HandMenu;
  t!: Strings;
  private readonly preview: Preview;
  /** The same in the corner during a run. */
  private readonly small: Preview;
  private readonly notice = el('p', { class: 'notice', attr: { 'aria-hidden': 'true' } });
  private shown = '';
  /** What the last run has brought. */
  earned: Finish = NOTHING;
  /** What the runner beside the panel shows. */
  demo: PracticeMove | 'hands' | null = null;
  private slowSince = 0;
  private agreedSince = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly spoken: HTMLElement,
    private readonly diagnostics: HTMLElement,
    video: HTMLVideoElement,
    private readonly game: Game,
    private readonly choices: Choices,
    private readonly wishes: Wishes
  ) {
    this.preview = new Preview(video);
    this.small = new Preview(video, SMALL);
    this.translate();
  }

  /** Name of the screen that is shown. */
  get name(): string {
    return this.shown;
  }

  /** Takes over the language and forgets the screens in the old one. */
  translate(): void {
    this.t = LANGUAGES[this.choices.language];
    document.documentElement.lang = this.choices.language;
    this.hud = new Hud(this.t, this.wishes.pause);
    this.hands = new HandMenu(this.t.byHand);
    this.setup = new SetupScreen(this.t, this.wishes, this.choices, this.preview.canvas);
    this.shown = '';
  }

  home(store: Store, choose: (mode: OpenMode) => void): void {
    this.show('home', homeScreen(this.t, this.wishes, this.choices, mode => store.best(mode), choose));
  }

  worlds(store: Store, choose: (world: WorldId) => void): void {
    this.show('worlds', worldScreen(this.t, this.wishes, this.choices.world, store.stamps, world => store.bestIn(world), choose));
  }

  runners(stamps: number, change: (part: Partial<LookChoice>) => void): void {
    this.show('runners', runnerScreen(this.t, this.choices, stamps, change, this.wishes.home));
  }

  settings(cameras: readonly CameraName[], change: (part: Partial<Choices>) => void, close: () => void): void {
    // Somebody in a pause would lose the run with it.
    const test = this.game.phase === 'idle' ? this.wishes.testMoves : null;
    const goBack = this.root.querySelector('.settings') ? placeIn(this.root, '.choices') : null;
    this.show('settings', settingsScreen(this.t, this.choices, cameras, change, close, test));
    goBack?.();
  }

  /** Where to stand and how to move, before the browser asks for the camera. */
  prepare(): void {
    this.showSetup();
    this.setup.prepare();
  }

  waitForCamera(): void {
    this.showSetup();
    this.setup.waitFor(this.t.askCamera);
  }

  waitForModel(): void {
    this.showSetup();
    this.setup.waitFor(this.t.loading);
  }

  problem(problem: CameraProblem | 'model'): void {
    this.showSetup();
    this.setup.problem(problem);
  }

  /** Says for a moment whether the sound is on, and brings the buttons for it up to date. */
  showMuted(): void {
    const { t, choices, root } = this;
    const { isMuted } = choices;
    root.querySelectorAll<HTMLElement>('.mute').forEach(own => showMute(own, isMuted, t.sound));
    this.notice.textContent = this.spoken.textContent = isMuted ? t.sound.isOff : t.sound.isOn;
    this.notice.getAnimations().forEach(animation => animation.cancel());
    this.notice.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], NOTICE_MS);
  }

  offerSwap(isWanted: boolean): void {
    this.setup.offerSwap(isWanted);
  }

  count(left: number): void {
    this.showRun();
    this.hud.showCount(String(left));
  }

  /** The note tells what became of a run of the challenge. */
  changePhase(phase: Game['phase'], before: Game['phase'], store: Store, note: HTMLElement | null): void {
    document.body.dataset.phase = phase;
    if (phase === 'playing') {
      this.showRun();
      if (before === 'countdown') this.hud.showCount(this.t.jom);
    } else if (phase === 'paused') {
      this.pause();
    } else if (phase === 'result') {
      this.showResult(store, note);
    }
  }

  pause(): void {
    this.show('paused', this.hud.root, pauseScreen(this.t, this.wishes, this.game.input === 'camera', this.choices.isMuted));
  }

  seen(gesture: Gesture): void {
    this.hud.seen(gesture);
  }

  /** A coin was picked up at this place of the page. */
  collect(x: number, y: number): void {
    this.hud.collect(x, y);
  }

  /** How a movement of the training went. */
  answer(wasGood: boolean): void {
    this.hud.answer(wasGood ? this.t.play.good : this.t.play.later, wasGood);
  }

  /** Call it for every drawn picture. */
  update(pose: Pose | null, tracking: Tracking): void {
    const { game, choices } = this;
    const { session, phase, flow } = game;
    if (session) this.hud.update(session, tracking);
    if (session?.mode === 'training') this.guide(session.run);
    this.demo = null;
    if (phase === 'setup' || phase === 'lost') this.followPlayer();
    const now = performance.now() / 1000;
    if (phase !== 'setup' || tracking !== 'slow') this.slowSince = now;
    if (phase !== 'setup' || game.isWaitingForPlayer) this.agreedSince = now;
    this.setup.warnAboutSpeed(now - this.slowSince > SLOW_SECONDS);
    const { borders, side } = flow;
    const isSeen = game.unseenFor(now) < UNSEEN_SECONDS;
    const isPlain = BY_HAND.includes(this.shown);
    const sight = { pose, isMirrored: choices.isMirrored, borders, side, names: this.t.places };
    this.preview.draw({ ...sight, isGood: flow.issue === null });
    this.small.draw({ ...sight, isGood: isPlain ? isSeen : tracking === 'good', isPlain });
    // A camera that was unplugged sees no hands.
    if (isPlain && !this.hasPlayer) this.hands.leave();
    this.hands.update(game.confirm.progress, isSeen);
  }

  show(name: string, ...content: HTMLElement[]): void {
    this.shown = name;
    document.body.dataset.screen = name.split(' ')[0];
    const { hands } = this;
    const isByHand = BY_HAND.includes(name) && this.hasPlayer;
    this.root.replaceChildren(...content, ...(isByHand ? [hands.root] : []), this.diagnostics, this.notice);
    hands.close();
    if (isByHand) hands.open(content.at(-1)!, this.choices.showsCamera ? this.small.canvas : null);
    if (name !== 'run') content.at(-1)?.querySelector<HTMLElement>('input, .main')?.focus();
  }

  /** Whether somebody stands in front of a camera that works. */
  private get hasPlayer(): boolean {
    const { game } = this;
    return game.flow.stage !== 'no-camera' && (game.isBrowsing || game.input === 'camera');
  }

  private guide(run: Run): void {
    const { game, choices, t } = this;
    if (game.phase !== 'playing') {
      this.hud.hush();
      return;
    }
    const cue = cueOf(run, game.input);
    const move = cue && MOVES[cue.command];
    const hasKeys = game.input === 'keyboard';
    const name = move ? (hasKeys ? t.play.keys[move.key] : moveName(t, move.body, choices.jump, choices.steering)) : '';
    this.hud.tell(cue, cue?.command === Command.Duck && run.isLow ? t.play.stayLow : name, hasKeys);
  }

  private showSetup(): void {
    if (this.shown === 'setup') return;
    this.show('setup', this.setup.root);
  }

  private showRun(): void {
    if (this.shown === 'run') return;
    this.hud.watch(this.choices.showsCamera && this.game.input === 'camera' ? this.small.canvas : null);
    this.show('run', this.hud.root);
  }

  private showResult(store: Store, note: HTMLElement | null): void {
    const { t, game } = this;
    const { run, seconds, mode } = game.session!;
    const { coins, score, obstacle, missed, course } = run;
    const { world } = this.choices;
    const earned = (this.earned = store.finish(coins, score, world, mode));
    const own = { mode, world, coins, score, obstacle, missed: missed.size, rows: course.rows.length };
    this.show('result', resultScreen(t, this.wishes, { ...own, metres: run.mm / 1000, seconds, earned, hasStamp: store.stamps.includes(world), note }));
    const news = earned.stamp ? `. ${t.travel.newStamp}: ${t.travel.worlds[world].place}` : '';
    this.spoken.textContent = mode === 'training' ? t.play.trained : `${titleOf(t, own)} ${coins} ${t.coins}${news}`;
  }

  /** Before a run, and whenever the player has to be found again. */
  private followPlayer(): void {
    const { game, setup, t } = this;
    const { flow } = game;
    switch (flow.stage) {
      case 'searching':
      case 'positioning':
      case 'calibrating':
        this.showSetup();
        setup.place(flow.issue, flow.progress);
        break;
      case 'practice':
        this.showSetup();
        this.demo = setup.practise(flow);
        break;
      case 'ready':
        if (game.isWaitingForPlayer) {
          this.showSetup();
          setup.ready(game.confirm.progress);
          this.demo = 'hands';
        } else this.askToStand();
        break;
      default: {
        const reason = flow.stage === 'no-camera' ? t.cameraGone : flow.isCovered ? t.coveredHint : flow.stage === 'returning' ? t.stand : t.lostHint;
        const name = `lost ${reason}`;
        if (this.shown !== name) this.show(name, this.hud.root, lostScreen(t, this.wishes, t.lostTitle, reason));
      }
    }
  }

  /** The player wants to run and only has to stand upright. Most do so before they could read about it. */
  private askToStand(): void {
    const { t } = this;
    if (this.shown === 'setup') this.setup.ready(null);
    else if (this.shown !== 'stand' && performance.now() / 1000 - this.agreedSince > STAND_SECONDS) {
      this.show('stand', this.hud.root, lostScreen(t, this.wishes, t.readyTitle, t.stand));
    }
  }
}
