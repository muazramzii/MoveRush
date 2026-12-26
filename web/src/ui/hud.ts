import type { Game } from '../game/game';
import type { PoseTracker } from '../pose/tracker';
import { button, el } from './dom';
import { clock } from './screens';
import type { Strings } from './strings';

export type Tracking = 'none' | 'good' | 'slow' | 'lost';

/** Fewer poses in a second than this miss quick movements. */
const SLOW_POSES = 14;

export function trackingOf(game: Game, tracker: PoseTracker, now: number): Tracking {
  if (game.input === 'keyboard') return 'none';
  if (game.phase === 'lost') return 'lost';
  return tracker.rate.perSecond(now) < SLOW_POSES ? 'slow' : 'good';
}

/** The few things that matter during a run. The middle stays free for the track. */
export class Hud {
  readonly root: HTMLElement;
  readonly preview = el('div', { class: 'preview' });
  private readonly coins = el('b', {}, '0');
  private readonly coinBox: HTMLElement;
  private readonly time = el('p', { class: 'time' }, '2:00');
  private readonly status = el('p', { class: 'status', attr: { role: 'status' } });
  private readonly count = el('p', { class: 'count', attr: { 'aria-hidden': 'true' } });
  private shownCoins = 0;
  private tracking: Tracking = 'none';
  private countEnd = 0;

  constructor(
    private readonly t: Strings,
    pause: () => void
  ) {
    this.coinBox = el('p', { class: 'coins' }, el('i', { class: 'coin' }), this.coins);
    const stop = button(t.pause, pause, 'plain');
    // Arrow keys and the space bar belong to the runner here, so the button takes no focus.
    stop.tabIndex = -1;
    this.root = el('section', { class: 'hud' }, this.coinBox, el('div', { class: 'right' }, this.time, stop), this.count, this.status, this.preview);
  }

  update(coins: number, secondsLeft: number, tracking: Tracking): void {
    if (coins !== this.shownCoins) {
      this.coins.textContent = String(coins);
      if (coins > this.shownCoins) replay(this.coinBox, 'gain');
      this.shownCoins = coins;
    }
    const time = clock(secondsLeft);
    if (this.time.textContent !== time) this.time.textContent = time;
    this.time.classList.toggle('late', secondsLeft <= 10);
    if (tracking === this.tracking) return;
    this.tracking = tracking;
    this.status.dataset.state = tracking;
    const { t } = this;
    this.status.textContent = { none: '', good: t.tracking, slow: t.trackingSlow, lost: t.trackingLost }[tracking];
  }

  showCount(text: string): void {
    this.count.textContent = text;
    replay(this.count, 'pop');
    window.clearTimeout(this.countEnd);
    this.countEnd = window.setTimeout(() => (this.count.textContent = ''), 950);
  }
}

/** Starts a short animation again from the beginning. */
function replay(element: HTMLElement, name: string): void {
  element.classList.remove(name);
  element.getBoundingClientRect();
  element.classList.add(name);
}
