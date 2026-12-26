import type { Cue } from '../game/cue';
import type { Game } from '../game/game';
import type { PoseTracker } from '../pose/tracker';
import { Command } from '../sim/rules';
import type { Session } from '../sim/session';
import { button, el } from './dom';
import { clock } from './result-screen';
import type { Strings } from './strings';

export type Tracking = 'none' | 'good' | 'slow' | 'lost';

/** The keys of the movements, for somebody who plays without a camera. */
const KEYS = { [Command.Left]: '\u2190', [Command.Right]: '\u2192', [Command.Jump]: '\u2191', [Command.Duck]: '\u2193' } as const;
const LATE = 10;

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
  readonly preview = el('div', { class: 'preview' });
  private readonly coins = el('b', {}, '0');
  private readonly coinBox: HTMLElement;
  private readonly time = el('p', { class: 'time' });
  private readonly key = el('kbd', { attr: { 'aria-hidden': 'true' } });
  private readonly told = el('span');
  private readonly cue = el('p', { class: 'cue', attr: { role: 'status' } }, this.key, this.told);
  private readonly status = el('p', { class: 'status', attr: { role: 'status' } });
  private readonly count = el('p', { class: 'count', attr: { 'aria-hidden': 'true' } });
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
    this.root = el('section', { class: 'hud' }, this.coinBox, el('div', { class: 'right' }, this.time, stop), this.count, this.cue, this.status, this.preview);
    this.cue.hidden = true;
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
    this.status.dataset.state = tracking;
    const { t } = this;
    this.status.textContent = { none: '', good: t.tracking, slow: t.trackingSlow, lost: t.trackingLost }[tracking];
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

/** Starts a short animation again from the beginning. */
function replay(element: HTMLElement, name: string): void {
  element.classList.remove(name);
  element.getBoundingClientRect();
  element.classList.add(name);
}
