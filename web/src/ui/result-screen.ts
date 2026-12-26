import { missingCoins } from '../game/stamps';
import type { Finish } from '../game/store';
import type { Mode } from '../sim/modes';
import { Hazard } from '../sim/rules';
import type { WorldId } from '../view/worlds/plan';
import { button, el } from './dom';
import type { Wishes } from './screens';
import { stamp } from './stamp';
import type { Strings } from './strings';

export interface Result {
  readonly mode: Mode;
  readonly world: WorldId;
  readonly coins: number;
  readonly score: number;
  readonly metres: number;
  readonly seconds: number;
  readonly obstacle: Hazard;
  /** Obstacles of a training, and those that the runner ran into. */
  readonly rows: number;
  readonly missed: number;
  readonly earned: Finish;
  /** Whether the world has its stamp, from this run or an earlier one. */
  readonly hasStamp: boolean;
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

const panel = (title: string, ...content: (HTMLElement | null)[]) =>
  el('section', { class: 'panel result', attr: { role: 'dialog', 'aria-label': title } }, el('h1', {}, title), ...content);

/** The main button can be pressed with both hands up, by somebody who stands far from the keys. */
const hands = (t: Strings, { hasCamera }: Result) => (hasCamera ? el('p', { class: 'small hands' }, el('i', { class: 'hold' }), t.handsAgain) : null);

export const titleOf = (t: Strings, { mode, obstacle }: Pick<Result, 'mode' | 'obstacle'>) =>
  mode === 'training' ? t.play.trained : HITS[obstacle] ? t.overTitle : t.doneTitle;

export function resultScreen(t: Strings, wishes: Wishes, result: Result): HTMLElement {
  if (result.mode === 'training') return trainingScreen(t, wishes, result);
  const hint = HITS[result.obstacle];
  const fact = (name: string, value: string) => el('div', {}, el('dt', {}, name), el('dd', {}, value));
  return panel(
    titleOf(t, result),
    el('p', { class: 'where' }, t.play.where(t.travel.worlds[result.world].name, t.play.modes[result.mode])),
    el('p', { class: 'total' }, el('b', {}, String(result.coins)), el('span', {}, t.coins)),
    result.earned.isRecord ? el('p', { class: 'badge' }, t.best) : null,
    rewardOf(t, result),
    hint ? el('p', { class: 'advice' }, t[hint]) : null,
    result.note,
    el('dl', {}, fact(t.score, String(result.score)), fact(t.distance, `${Math.round(result.metres)} m`), fact(t.time, clock(result.seconds))),
    button(t.again, wishes.again, 'main'),
    el('div', { class: 'pair' }, result.note ? button(t.online.challenge, wishes.challenge) : button(t.travel.choose, wishes.worlds), button(t.home, wishes.home, 'plain back')),
    hands(t, result)
  );
}

/** A new stamp and what it opens, or how little was missing. */
function rewardOf(t: Strings, { world, coins, hasStamp, earned }: Result): HTMLElement | null {
  const { place } = t.travel.worlds[world];
  if (earned.stamp) {
    const outfit = earned.outfit && el('p', {}, `${t.cast.newOutfit}: ${t.cast.outfits[earned.outfit]}`);
    return el('div', { class: 'reward' }, stamp(world, true), el('div', {}, el('b', {}, `${t.travel.newStamp}: ${place}`), outfit));
  }
  return hasStamp ? null : el('div', { class: 'reward' }, stamp(world, false), el('p', {}, t.travel.missing(missingCoins(coins), place)));
}

/** Says how many movements worked and leads on to a real run. */
function trainingScreen(t: Strings, wishes: Wishes, result: Result): HTMLElement {
  const { rows, missed } = result;
  return panel(
    t.play.trained,
    el('p', { class: 'where' }, t.play.passed(rows - missed, rows)),
    el('p', { class: 'advice' }, missed === 0 ? t.play.allPassed : t.play.somePassed),
    button(t.start, wishes.goOn, 'main'),
    button(t.play.repeat, wishes.again),
    hands(t, result),
    button(t.home, wishes.home, 'plain back')
  );
}
