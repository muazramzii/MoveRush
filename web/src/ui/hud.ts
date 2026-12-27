import type { Cue } from '../game/cue';
import type { Game } from '../game/game';
import type { Gesture } from '../motion/interpreter';
import type { PoseTracker } from '../pose/tracker';
import { Command } from '../sim/rules';
import type { Session } from '../sim/session';
import { button, el, replay } from './dom';
import { clock } from './result-screen';
import type { Strings } from './strings';

export type Tracking = 'none' | 'good' | 'slow' | 'lost';

/** The way of each movement, which is also its key for somebody who plays without a camera. */
const ARROWS = { left: '\u2190', right: '\u2192', jump: '\u2191', crouch: '\u2193' } as const satisfies Record<Gesture, string>;
const KEYS = { [Command.Left]: ARROWS.left, [Command.Right]: ARROWS.right, [Command.Jump]: ARROWS.jump, [Command.Duck]: ARROWS.crouch } as const;
const LATE = 10;
/** Coins on their way to the counter at the same time. */
const FLYING = 5;
const FLIGHT_MS = 380;

/** Fewer poses in a second than this miss quick movements. */
const SLOW_POSES = 14;

export function trackingOf(game: Game, tracker: PoseTracker, now: number): Tracking {
  if (game.input === 'keyboard') return 'none';
  if (game.phase === 'lost') return 'lost';
  return tracker.rate.perSecond(now) < SLOW_POSES ? 'slow' : 'good';
}

/** What decides when this run is over, or how far it went when nothing but a hit ends it. */
function measureOf({ mode, run, secondsLeft }: Session): string {
  if (mode === 'quick') return `${Math.floor(run.mm / 1000)} m`;
  if (mode !== 'training') return clock(secondsLeft);
  const all = run.course.rows.length;
  return `${Math.min(run.cleared + 1, all)} / ${all}`;
}

/** The few things that matter during a run. The middle stays free for the track. */
export class Hud {
  readonly root: HTMLElement;
  /** What the camera sees, with the last movement that it recognised. */
  private readonly move = el('p', { class: 'move', attr: { 'aria-hidden': 'true' } });
  private readonly view = el('div', { class: 'preview' });
  private readonly coins = el('b', {}, '0');
  private readonly coinBox: HTMLElement;
  private readonly time = el('p', { class: 'time' });
  private readonly key = el('kbd', { attr: { 'aria-hidden': 'true' } });
  private readonly told = el('span');
  private readonly cue = el('p', { class: 'cue', attr: { role: 'status' } }, this.key, this.told);
  private readonly status = el('p', { class: 'status', attr: { role: 'status' } });
  private readonly count = el('p', { class: 'count', attr: { 'aria-hidden': 'true' } });
  private readonly flying = Array.from({ length: FLYING }, () => el('i', { class: 'coin flying', attr: { 'aria-hidden': 'true' } }));
  private nextFlying = 0;
  private goal = { size: '', x: 0, y: 0 };
  private shownCoins = 0;
  private tracking: Tracking = 'none';
  private countEnd = 0;
  private praiseEnd = 0;

  constructor(
    private readonly t: Strings,
    pause: () => void
  ) {
    this.coinBox = el('p', { class: 'coins' }, el('i', { class: 'coin' }), this.coins);
    const stop = button(t.pause, pause, 'plain');
    // Arrow keys and the space bar belong to the runner here, so the button takes no focus.
    stop.tabIndex = -1;
    this.root = el('section', { class: 'hud' }, this.coinBox, el('div', { class: 'right' }, this.time, stop), this.count, this.cue, this.status, this.view, this.move, ...this.flying);
    this.cue.hidden = true;
  }

  /** Puts the picture of the camera into the corner, or takes it away. */
  watch(picture: HTMLCanvasElement | null): void {
    this.view.replaceChildren(...(picture ? [picture] : []));
    this.view.hidden = this.move.hidden = !picture;
  }

  seen(gesture: Gesture): void {
    const [word, arrow] = [this.t.seen[gesture], ARROWS[gesture]];
    // An arrow to the right stands at the right.
    this.move.textContent = gesture === 'right' ? `${word} ${arrow}` : `${arrow} ${word}`;
    this.move.dataset.kind = gesture;
    replay(this.move, 'fresh');
  }

  update(session: Session, tracking: Tracking): void {
    const { coins } = session.run;
    if (coins !== this.shownCoins) {
      this.coins.textContent = String(coins);
      if (coins > this.shownCoins) replay(this.coinBox, 'gain');
      this.shownCoins = coins;
    }
    const measure = measureOf(session);
    if (this.time.textContent !== measure) this.time.textContent = measure;
    this.time.classList.toggle('late', session.secondsLeft <= LATE);
    if (tracking === this.tracking) return;
    this.tracking = tracking;
    this.status.dataset.state = this.view.dataset.state = tracking;
    const { t } = this;
    this.status.textContent = { none: '', good: t.tracking, slow: t.trackingSlow, lost: t.trackingLost }[tracking];
  }

  /** The middle of the coin beside the counter. It only moves with the size of the window. */
  private counter(): { x: number; y: number } {
    const size = `${innerWidth} ${innerHeight}`;
    if (size !== this.goal.size) {
      const { left, top, width, height } = this.coinBox.firstElementChild!.getBoundingClientRect();
      this.goal = { size, x: left + width / 2, y: top + height / 2 };
    }
    return this.goal;
  }

  /** A coin flies from the runner to the counter. */
  collect(x: number, y: number): void {
    if (document.documentElement.classList.contains('calm')) return;
    const { x: goalX, y: goalY } = this.counter();
    const coin = this.flying[this.nextFlying]!;
    this.nextFlying = (this.nextFlying + 1) % FLYING;
    const at = (px: number, py: number, size: number) => `translate(${px.toFixed(0)}px, ${py.toFixed(0)}px) translate(-50%, -50%) scale(${size})`;
    coin.animate(
      [
        { transform: at(x, y, 0.8), opacity: 1 },
        // The way bends upwards, like something that was thrown.
        { transform: at(x + (goalX - x) * 0.4, y + (goalY - y) * 0.62, 0.9), opacity: 1, offset: 0.5 },
        { transform: at(goalX, goalY, 0.7), opacity: 0.4 }
      ],
      { duration: FLIGHT_MS, easing: 'ease-in' }
    );
  }

  /** What to do about the next obstacle of a training. */
  tell(cue: Cue | null, text: string, hasKeys: boolean): void {
    if (!cue) {
      if (performance.now() > this.praiseEnd) this.cue.hidden = true;
      return;
    }
    this.praiseEnd = 0;
    this.say(text, hasKeys ? KEYS[cue.command] : '', cue.isNow ? 'now' : 'soon');
  }

  /** Nothing has to be done while the run rests. */
  hush(): void {
    this.praiseEnd = 0;
    this.cue.hidden = true;
  }

  /** How the last movement went. */
  answer(text: string, wasGood: boolean): void {
    this.praiseEnd = performance.now() + 900;
    this.say(text, '', wasGood ? 'good' : 'later');
  }

  showCount(text: string): void {
    this.count.textContent = text;
    replay(this.count, 'pop');
    window.clearTimeout(this.countEnd);
    this.countEnd = window.setTimeout(() => (this.count.textContent = ''), 950);
  }

  private say(text: string, key: string, kind: 'soon' | 'now' | 'good' | 'later'): void {
    const { cue } = this;
    if (!cue.hidden && cue.dataset.kind === kind && this.told.textContent === text) return;
    this.told.textContent = text;
    this.key.textContent = key;
    this.key.hidden = key === '';
    cue.dataset.kind = kind;
    cue.hidden = false;
    replay(cue, 'fresh');
  }
}
