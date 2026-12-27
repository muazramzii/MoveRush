import type { Game, GameEvent, Phase } from '../game/game';
import type { Finish } from '../game/store';
import { Command } from '../sim/rules';
import type { Mixer } from './mixer';
import type { Voices } from './voices';

/** Coins that follow each other quickly climb this scale, in semitones. */
const CLIMB = [0, 2, 4, 7, 9, 12];
/** Longer than this between two coins, and the climb begins again. */
const COIN_REST = 0.9;
/** Coins closer than this make one sound. */
const COIN_GAP = 0.05;
/** Seconds before the end that are counted aloud. */
const LAST_SECONDS = 5;
const LAST_GAIN = 0.45;
/** A hit in training is no loss, so it is only half as loud. */
const MISSED_GAIN = 0.5;

/** What the last run has brought. */
export type Earned = Pick<Finish, 'isRecord' | 'stamp'>;

const semitones = (count: number) => 2 ** (count / 12);

/** Answers what happens in the game with a short sound. Everything it says can also be seen. */
export class Answers {
  private coinAt = -Infinity;
  private streak = 0;
  private wasAirborne = false;
  private wasReady = false;
  private practised = 0;
  private lastSecond = 0;

  constructor(
    private readonly game: Game,
    private readonly mixer: Mixer,
    private readonly effects: Voices,
    private readonly ui: Voices
  ) {}

  hear(event: GameEvent, now: number, earned: Earned): void {
    if (event.type === 'coins') this.ring(now);
    else if (event.type === 'move') this.move(event.command);
    else if (event.type === 'missed') this.effects.play('hit', { gain: MISSED_GAIN });
    else if (event.type === 'cleared') this.praise(event.wasHit);
    else if (event.type === 'count') this.effects.play('count');
    // On every other screen the pressed button is heard itself.
    else if (event.type === 'confirm' && this.game.phase === 'setup') this.ui.play('confirm');
    else if (event.type === 'swipe') this.ui.play('focus');
    else if (event.type === 'phase') this.enter(event.phase, event.before, earned);
  }

  /** Things that begin without an event. Call it for every drawn picture. */
  follow(): void {
    const { game, effects } = this;
    const { flow, session, phase } = game;
    const isReady = phase === 'setup' && flow.stage === 'ready';
    if (isReady && !this.wasReady) effects.play('ready');
    this.wasReady = isReady;
    if (flow.stage === 'practice' && flow.practised.size > this.practised) effects.play('gesture');
    this.practised = flow.practised.size;
    if (phase !== 'playing' || !session) return;
    const { isAirborne } = session.run;
    if (this.wasAirborne && !isAirborne) effects.play('land');
    this.wasAirborne = isAirborne;
    const left = Math.ceil(session.secondsLeft);
    if (left <= LAST_SECONDS && left !== this.lastSecond && left > 0) effects.play('count', { gain: LAST_GAIN });
    this.lastSecond = left;
  }

  press(target: EventTarget | null): void {
    const button = target instanceof Element ? target.closest('button') : null;
    if (!button) return;
    if (button.classList.contains('back')) this.ui.play('cancel');
    else this.ui.play(button.classList.contains('button') ? 'confirm' : 'focus');
  }

  focus(target: EventTarget | null): void {
    // Only for somebody who moves with keys. A mouse needs no sound to be followed.
    if (target instanceof Element && target.matches(':focus-visible')) this.ui.play('focus');
  }

  /** In training, a chime says that the movement worked. */
  private praise(wasHit: boolean): void {
    if (!wasHit && this.game.session?.mode === 'training') this.effects.play('gesture');
  }

  private ring(now: number): void {
    if (now - this.coinAt < COIN_GAP) return;
    this.streak = now - this.coinAt < COIN_REST ? this.streak + 1 : 0;
    this.coinAt = now;
    this.effects.play('coin', { rate: semitones(CLIMB[Math.min(this.streak, CLIMB.length - 1)]!) });
  }

  private move(command: Command): void {
    if (command === Command.Left) this.effects.play('swish', { side: -0.6 });
    else if (command === Command.Right) this.effects.play('swish', { side: 0.6, rate: 1.06 });
    else if (command === Command.Jump) this.effects.play('jump');
    else if (command === Command.Duck) this.effects.play('duck');
  }

  private enter(phase: Phase, before: Phase, { isRecord, stamp }: Earned): void {
    const { effects, mixer } = this;
    this.wasAirborne = false;
    if (phase === 'playing') effects.play('go');
    else if (phase === 'crashed') {
      mixer.makeRoom(0.3, 0.5);
      effects.play('hit');
    } else if (phase === 'result') {
      mixer.makeRoom(0.5, 1.6);
      effects.play(isRecord ? 'record' : before === 'crashed' && !stamp ? 'over' : 'finish');
      if (stamp) effects.play('stamp');
    } else if (phase === 'lost') effects.play('lost');
    else if (phase === 'countdown' && before === 'lost') effects.play('found');
  }
}
