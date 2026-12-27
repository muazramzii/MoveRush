import type { Choices } from '../game/store';
import type { PlaceIssue } from '../motion/calibrator';
import { PRACTICE_MOVES, type MotionFlow, type PracticeMove } from '../motion/flow';
import type { CameraProblem } from '../pose/camera';
import { button, el, optionRow, replay } from './dom';
import { room } from './room';
import { moveName, type Wishes } from './screens';
import type { Strings } from './strings';

type Part = 'space' | 'wait' | 'problem' | 'place' | 'practice' | 'ready';

/** The step that each part belongs to. After the last one everything is done. */
const STEPS: Record<Part, number> = { space: 0, wait: 1, problem: 1, place: 1, practice: 2, ready: 3 };
/** The parts in which the runner beside the panel shows something. */
const SHOWS: ReadonlySet<Part> = new Set(['practice', 'ready']);
const MARKS: Record<PracticeMove, string> = { left: '\u2190', right: '\u2192', jump: '\u2191', crouch: '\u2193', march: '\u21c5' };

/** From an empty living room to somebody who is ready to run, one thing at a time. */
export class SetupScreen {
  readonly root: HTMLElement;
  private readonly steps: readonly HTMLElement[];
  private readonly view = el('div', { class: 'view' });
  private readonly room: SVGElement;
  private readonly title = el('h1');
  private readonly advice = el('p', { class: 'advice', attr: { role: 'status' } });
  private readonly bar = el('i');
  private readonly progress = el('div', { class: 'progress', attr: { 'aria-hidden': 'true' } }, this.bar);
  private readonly extra = el('div', { class: 'extra' });
  private readonly actions = el('div', { class: 'actions' });
  private readonly swap: HTMLElement;
  private readonly slow: HTMLElement;
  private marks: ReadonlyMap<PracticeMove, HTMLElement> = new Map();
  private seenCount = 0;
  private shown = '';

  constructor(
    private readonly t: Strings,
    private readonly wishes: Wishes,
    private readonly choices: Choices,
    /** The player as in a mirror. */
    private readonly picture: HTMLElement
  ) {
    this.room = room(t.setup.distance);
    this.steps = t.setup.steps.map(name => el('li', {}, el('span', {}, name)));
    this.swap = el('div', { class: 'swap' }, el('p', {}, t.mirrorWrong), button(t.mirrorFix, wishes.swapSides));
    this.swap.hidden = true;
    this.slow = el('p', { class: 'notice', attr: { role: 'status' } }, t.slowComputer);
    this.slow.hidden = true;
    this.root = el(
      'section',
      { class: 'setup', attr: { 'aria-label': t.setup.label } },
      el(
        'div',
        { class: 'sheet' },
        el('ol', { class: 'steps' }, ...this.steps),
        this.view,
        el('div', { class: 'guide' }, this.title, this.advice, this.progress, this.extra, this.slow, this.swap, this.actions)
      )
    );
  }

  warnAboutSpeed(isSlow: boolean): void {
    this.slow.hidden = !isSlow;
  }

  offerSwap(isWanted: boolean): void {
    this.swap.hidden = !isWanted;
  }

  /** The first step, before the browser asks for the camera. */
  prepare(): void {
    const { t, wishes, choices } = this;
    this.show('space', t.setup.steps[0]!, '', 0, () => [
      button(t.setup.open, wishes.openCamera, 'main'),
      button(t.keyboard, wishes.keyboard),
      button(t.home, wishes.home, 'plain back')
    ]);
    const pick = <K extends 'jump' | 'steering'>(name: string, key: K, options: readonly (readonly [Choices[K], string])[]) =>
      el('fieldset', {}, el('legend', {}, name), optionRow(options, choices[key], value => wishes.choose({ [key]: value })));
    this.extra.replaceChildren(
      el('ul', { class: 'tips' }, ...t.setup.space.map(tip => el('li', {}, tip))),
      pick(t.jumpStyle, 'jump', [['hop', t.hop], ['hands', t.hands]]),
      pick(t.laneStyle, 'steering', [['position', t.position], ['lean', t.lean]]),
      el('p', { class: 'small' }, t.setup.care)
    );
  }

  waitFor(text: string): void {
    this.show('wait', this.t.setupTitle, text, 0, () => [
      button(this.t.keyboard, this.wishes.keyboard),
      button(this.t.cancel, this.wishes.home, 'plain back')
    ]);
  }

  problem(problem: CameraProblem | 'model'): void {
    const text = problem === 'model' ? this.t.modelFailed : this.t.problems[problem];
    this.show('problem', this.t.camera, text, 0, () => [
      problem === 'model' ? null : button(this.t.retry, this.wishes.openCamera, 'main'),
      button(this.t.keyboard, this.wishes.keyboard),
      button(this.t.home, this.wishes.home, 'plain back')
    ], problem);
  }

  place(issue: PlaceIssue | null, progress: number): void {
    this.show('place', this.t.setupTitle, issue ? this.t.issues[issue] : this.t.measuring, progress, () => [
      button(this.t.cancel, this.wishes.home, 'plain back')
    ]);
    this.root.dataset.good = String(issue === null);
  }

  /** The movements one after the other. The sensitivity is changed where it can be felt. */
  practise({ practised, seen, seenCount }: MotionFlow): PracticeMove | null {
    const { t, choices, wishes } = this;
    const next = PRACTICE_MOVES.find(move => !practised.has(move)) ?? null;
    const name = (move: PracticeMove) => moveName(t, move, choices.jump, choices.steering);
    const isNew = this.show('practice', t.practiceTitle, next ? name(next) : '', 0, () => [
      button(t.skip, wishes.skipPractice),
      button(t.recalibrate, wishes.recalibrate, 'plain'),
      button(t.home, wishes.home, 'plain back')
    ]);
    if (isNew) {
      this.marks = new Map(PRACTICE_MOVES.map(move => [move, el('li', {}, el('span', { class: 'unseen' }, name(move)), el('i', { attr: { 'aria-hidden': 'true' } }, MARKS[move]))]));
      const options = [['gentle', t.gentle], ['normal', t.normal], ['firm', t.firm]] as const;
      this.extra.replaceChildren(
        el('ol', { class: 'marks' }, ...this.marks.values()),
        el('fieldset', { class: 'feel' }, el('legend', {}, t.sensitivity), optionRow(options, choices.sensitivity, sensitivity => wishes.choose({ sensitivity })))
      );
      this.seenCount = seenCount;
    }
    for (const [move, mark] of this.marks) {
      const state = practised.has(move) ? 'done' : move === next ? 'next' : '';
      if (mark.className.split(' ')[0] === state) continue;
      mark.className = state;
      mark.firstElementChild!.textContent = state === 'done' ? `${name(move)}, ${t.setup.done}` : name(move);
    }
    if (seen && seenCount !== this.seenCount) replay(this.marks.get(seen)!, 'seen');
    this.seenCount = seenCount;
    return next;
  }

  /** Waits for raised hands, or, without a progress, for somebody who stands upright. */
  ready(progress: number | null): void {
    const { t, wishes } = this;
    this.show('ready', t.readyTitle, progress === null ? t.stand : t.readyHint, progress ?? 1, () => [
      button(t.go, wishes.go, 'main'),
      button(t.setup.practise, wishes.practise),
      button(t.recalibrate, wishes.recalibrate, 'plain'),
      button(t.home, wishes.home, 'plain back')
    ]);
  }

  /** Returns true when the part has just begun. */
  private show(part: Part, title: string, advice: string, progress: number, actions: () => (HTMLElement | null)[], kind = ''): boolean {
    if (this.title.textContent !== title) this.title.textContent = title;
    if (this.advice.textContent !== advice) this.advice.textContent = advice;
    this.bar.style.transform = `scaleX(${progress.toFixed(3)})`;
    // The picture of the player may have been in the corner of a run in the meantime.
    const picture = STEPS[part] > 0 && part !== 'wait' && part !== 'problem' ? this.picture : this.room;
    if (this.view.firstChild !== picture) this.view.replaceChildren(picture);
    if (part + kind === this.shown) return false;
    this.shown = part + kind;
    this.root.dataset.part = part;
    this.root.classList.toggle('shows', SHOWS.has(part));
    this.advice.hidden = advice === '';
    this.progress.hidden = part !== 'place' && part !== 'ready';
    this.steps.forEach((step, index) => {
      step.className = index < STEPS[part] ? 'done' : '';
      if (index === STEPS[part]) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
    });
    this.extra.replaceChildren();
    this.actions.replaceChildren(...actions().filter(action => action !== null));
    this.actions.querySelector('button')?.focus();
    return true;
  }
}
