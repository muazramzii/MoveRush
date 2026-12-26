import type { Best } from '../game/store';
import type { PlaceIssue } from '../motion/calibrator';
import { PRACTICE_MOVES, type PracticeMove } from '../motion/flow';
import type { JumpStyle, LaneStyle } from '../motion/settings';
import type { CameraProblem } from '../pose/camera';
import { Hazard } from '../sim/rules';
import { button, el } from './dom';
import type { Strings } from './strings';

/** What a player can ask for on the screens. */
export interface Wishes {
  readonly start: () => void;
  readonly keyboard: () => void;
  readonly settings: () => void;
  readonly challenge: () => void;
  readonly home: () => void;
  readonly go: () => void;
  readonly skipPractice: () => void;
  readonly recalibrate: () => void;
  readonly swapSides: () => void;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly again: () => void;
  readonly retryCamera: () => void;
}

export interface Result {
  readonly coins: number;
  readonly score: number;
  readonly metres: number;
  readonly seconds: number;
  readonly obstacle: Hazard;
  readonly isRecord: boolean;
  readonly hasCamera: boolean;
  /** What became of the run on the server, for a run of the challenge. */
  readonly note: HTMLElement | null;
}

const HITS: Partial<Record<Hazard, 'hitBlock' | 'hitLow' | 'hitHigh'>> = {
  [Hazard.Block]: 'hitBlock',
  [Hazard.Low]: 'hitLow',
  [Hazard.High]: 'hitHigh'
};

export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/** The wordmark: letters that lean into the run. */
const mark = () => el('p', { class: 'mark', attr: { 'aria-label': 'MoveRush' } }, el('span', {}, 'Move'), el('b', {}, 'Rush'));

export function homeScreen(t: Strings, wishes: Wishes, best: Best | null): HTMLElement {
  return el(
    'section',
    { class: 'home' },
    el(
      'header',
      { class: 'edge' },
      mark(),
      button(t.settings, wishes.settings, 'plain')
    ),
    el(
      'div',
      { class: 'invite' },
      best ? el('p', { class: 'record' }, el('b', {}, String(best.coins)), ` ${t.coins}`) : null,
      button(t.start, wishes.start, 'main'),
      button(t.online.challenge, wishes.challenge),
      button(t.keyboard, wishes.keyboard),
      el('p', { class: 'small' }, t.privacy)
    )
  );
}

/** Shows the player and what to do, one thing at a time. */
export class SetupScreen {
  readonly root: HTMLElement;
  readonly view = el('div', { class: 'view' });
  private readonly title = el('h1');
  private readonly advice = el('p', { class: 'advice', attr: { role: 'status' } });
  private readonly bar = el('i');
  private readonly progress = el('div', { class: 'progress', attr: { 'aria-hidden': 'true' } }, this.bar);
  private readonly moves = el('ol', { class: 'moves' });
  private readonly actions = el('div', { class: 'actions' });
  private readonly swap: HTMLElement;
  private readonly slow: HTMLElement;
  private shown = '';

  constructor(
    private readonly t: Strings,
    private readonly wishes: Wishes
  ) {
    this.swap = el('div', { class: 'swap' }, el('p', {}, t.mirrorWrong), button(t.mirrorFix, wishes.swapSides));
    this.swap.hidden = true;
    this.slow = el('p', { class: 'notice', attr: { role: 'status' } }, t.slowComputer);
    this.slow.hidden = true;
    this.root = el(
      'section',
      { class: 'setup' },
      this.view,
      el('div', { class: 'guide' }, this.title, this.advice, this.progress, this.moves, this.slow, this.swap, this.actions)
    );
  }

  warnAboutSpeed(isSlow: boolean): void {
    this.slow.hidden = !isSlow;
  }

  offerSwap(isWanted: boolean): void {
    this.swap.hidden = !isWanted;
  }

  waitFor(text: string): void {
    this.show('wait', this.t.setupTitle, text, 0, () => [button(this.t.cancel, this.wishes.home, 'plain')]);
  }

  problem(problem: CameraProblem | 'model'): void {
    const text = problem === 'model' ? this.t.modelFailed : this.t.problems[problem];
    this.show(`problem-${problem}`, this.t.camera, text, 0, () => [
      problem === 'model' ? null : button(this.t.retry, this.wishes.retryCamera, 'main'),
      button(this.t.keyboard, this.wishes.keyboard),
      button(this.t.home, this.wishes.home, 'plain')
    ]);
  }

  place(issue: PlaceIssue | null, progress: number): void {
    const text = issue ? this.t.issues[issue] : this.t.measuring;
    this.show('place', this.t.setupTitle, issue === 'no-body' ? `${this.t.setupHint} ${text}` : text, progress, () => [
      button(this.t.cancel, this.wishes.home, 'plain')
    ]);
  }

  practise(done: ReadonlySet<PracticeMove>, jump: JumpStyle, lanes: LaneStyle): PracticeMove | null {
    const next = PRACTICE_MOVES.find(move => !done.has(move)) ?? null;
    const name = (move: PracticeMove) =>
      move === 'jump' && jump === 'hands'
        ? this.t.raise
        : lanes === 'position' && (move === 'left' || move === 'right')
          ? this.t[move === 'left' ? 'stepLeft' : 'stepRight']
          : this.t.moves[move];
    this.show('practice', this.t.practiceTitle, next ? name(next) : '', 0, () => [
      button(this.t.skip, this.wishes.skipPractice),
      button(this.t.recalibrate, this.wishes.recalibrate, 'plain')
    ]);
    const key = [...done].join();
    if (this.moves.dataset.key !== key) {
      this.moves.dataset.key = key;
      this.moves.replaceChildren(
        ...PRACTICE_MOVES.map(move =>
          el('li', { class: done.has(move) ? 'done' : move === next ? 'next' : '' }, name(move))
        )
      );
    }
    return next;
  }

  ready(progress: number): void {
    this.show('ready', this.t.readyTitle, this.t.readyHint, progress, () => [
      button(this.t.go, this.wishes.go, 'main'),
      button(this.t.recalibrate, this.wishes.recalibrate, 'plain')
    ]);
  }

  private show(part: string, title: string, advice: string, progress: number, actions: () => (HTMLElement | null)[]): void {
    if (this.title.textContent !== title) this.title.textContent = title;
    if (this.advice.textContent !== advice) this.advice.textContent = advice;
    this.bar.style.transform = `scaleX(${progress.toFixed(3)})`;
    if (part === this.shown) return;
    this.shown = part;
    this.root.dataset.part = part;
    this.progress.hidden = part !== 'place' && part !== 'ready';
    this.moves.hidden = part !== 'practice';
    this.actions.replaceChildren(...actions().filter(action => action !== null));
    this.actions.querySelector('button')?.focus();
  }
}

export function pauseScreen(t: Strings, wishes: Wishes, hasCamera: boolean): HTMLElement {
  return el(
    'section',
    { class: 'panel', attr: { role: 'dialog', 'aria-label': t.pausedTitle } },
    el('h1', {}, t.pausedTitle),
    button(t.resume, wishes.resume, 'main'),
    button(t.restart, wishes.again),
    hasCamera ? button(t.recalibrate, wishes.recalibrate) : null,
    button(t.home, wishes.home, 'plain')
  );
}

export function lostScreen(t: Strings, wishes: Wishes, reason: string): HTMLElement {
  return el(
    'section',
    { class: 'panel', attr: { role: 'dialog', 'aria-label': t.lostTitle } },
    el('h1', {}, t.lostTitle),
    el('p', { class: 'advice' }, reason),
    button(t.recalibrate, wishes.recalibrate),
    button(t.home, wishes.home, 'plain')
  );
}

export function resultScreen(t: Strings, wishes: Wishes, result: Result): HTMLElement {
  const hint = HITS[result.obstacle];
  const fact = (name: string, value: string) => el('div', {}, el('dt', {}, name), el('dd', {}, value));
  return el(
    'section',
    { class: 'panel result', attr: { role: 'dialog', 'aria-label': hint ? t.overTitle : t.doneTitle } },
    el('h1', {}, hint ? t.overTitle : t.doneTitle),
    el('p', { class: 'total' }, el('b', {}, String(result.coins)), el('span', {}, t.coins)),
    result.isRecord ? el('p', { class: 'badge' }, t.best) : null,
    hint ? el('p', { class: 'advice' }, t[hint]) : null,
    result.note,
    el(
      'dl',
      {},
      fact(t.score, String(result.score)),
      fact(t.distance, `${Math.round(result.metres)} m`),
      fact(t.time, clock(result.seconds))
    ),
    button(t.again, wishes.again, 'main'),
    result.note ? button(t.online.challenge, wishes.challenge) : null,
    result.hasCamera ? el('p', { class: 'small hands' }, el('i', { class: 'hold' }), t.handsAgain) : null,
    button(t.home, wishes.home, 'plain')
  );
}
