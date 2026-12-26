import type { Board, Entry, Scope } from '../online/boards';
import type { Division } from '../online/ranked';
import { button, el } from './dom';
import { podium, STEPS } from './podium';
import type { Strings } from './strings';

/** What a player can ask for on the page of the weekly challenge. */
export interface BoardWishes {
  readonly runCamera: () => void;
  readonly runKeyboard: () => void;
  readonly choose: (division: Division, scope: Scope) => void;
  readonly signIn: () => void;
  readonly signOut: () => void;
  readonly deleteAccount: () => void;
  readonly home: () => void;
}

const DIVISIONS: readonly Division[] = ['motion', 'motion_assisted', 'keyboard'];
const SCOPES: readonly Scope[] = ['week', 'all_time'];

/** The challenge of the week on one side and its board on the other. */
export class BoardScreen {
  readonly root: HTMLElement;
  private readonly table = el('div', { class: 'table', attr: { role: 'status' } });
  private readonly end = el('p', { class: 'small' });
  private readonly notice = el('p', { class: 'notice', attr: { role: 'alert' } });
  private readonly actions = el('div', { class: 'invite' });
  private readonly tabs = el('div', { class: 'tabs' });

  constructor(
    private readonly t: Strings,
    private readonly wishes: BoardWishes
  ) {
    const { online } = t;
    this.notice.hidden = this.end.hidden = true;
    this.root = el(
      'section',
      { class: 'challenge', attr: { 'aria-label': online.challenge } },
      el('div', { class: 'guide' }, el('h1', {}, online.challenge), el('p', { class: 'advice' }, online.challengeHint), this.end, this.notice, this.actions),
      el('div', { class: 'board' }, this.tabs, this.table)
    );
  }

  /** Shows who plays, and what they can do. */
  welcome(name: string | null): void {
    const { t, wishes } = this;
    const { online } = t;
    this.actions.replaceChildren(
      ...(name === null
        ? [button(online.signInToRun, wishes.signIn, 'main')]
        : [
            button(online.runCamera, wishes.runCamera, 'main'),
            button(online.runKeyboard, wishes.runKeyboard),
            el(
              'div',
              { class: 'account' },
              el('p', {}, `${online.playingAs} `, el('b', {}, name)),
              button(online.signOut, wishes.signOut, 'plain'),
              button(online.deleteAccount, wishes.deleteAccount, 'plain')
            )
          ]),
      button(t.home, wishes.home, 'plain back')
    );
  }

  until(end: Date): void {
    this.end.textContent = this.t.online.until(end);
    this.end.hidden = false;
  }

  say(text: string): void {
    this.notice.textContent = text;
    this.notice.hidden = text === '';
  }

  load(division: Division, scope: Scope): void {
    const { online } = this.t;
    const tab = (text: string, isChosen: boolean, choose: () => void) =>
      el('button', { class: 'option', attr: { type: 'button', 'aria-pressed': String(isChosen) }, on: { click: choose } }, text);
    // Whoever changes the board with the keys keeps their place in the row.
    const place = [...this.tabs.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement);
    this.tabs.replaceChildren(
      el('div', { class: 'options' }, ...DIVISIONS.map(name => tab(online.divisions[name], name === division, () => this.wishes.choose(name, scope)))),
      el('div', { class: 'options' }, ...SCOPES.map(name => tab(name === 'week' ? online.week : online.allTime, name === scope, () => this.wishes.choose(division, name))))
    );
    if (place >= 0) this.tabs.querySelectorAll('button')[place]?.focus();
    this.table.replaceChildren(el('p', {}, online.loadingBoard));
  }

  show(board: Board): void {
    const { online, coins } = this.t;
    if (board.entries.length === 0) {
      this.table.replaceChildren(el('p', {}, online.emptyBoard));
      return;
    }
    const others = board.entries.slice(STEPS);
    if (others.length === 0 && !board.me) {
      this.table.replaceChildren(podium(this.t, board.entries));
      return;
    }
    const cell = (name: string, kind: string) => el('th', { class: kind, attr: { scope: 'col' } }, name);
    this.table.replaceChildren(
      podium(this.t, board.entries),
      el(
        'table',
        {},
        el('thead', {}, el('tr', {}, cell(online.rank, 'place'), cell(online.player, ''), cell(coins, 'number'))),
        el('tbody', {}, ...others.map(entry => this.row(entry)), board.me && this.row(board.me, 'below'))
      )
    );
  }

  fail(again: () => void): void {
    const { t } = this;
    this.table.replaceChildren(el('p', {}, t.online.noBoard), button(t.retry, again));
  }

  private row({ rank, name, coins, isMe }: Entry, kind = ''): HTMLElement {
    const you = isMe ? el('span', { class: 'you' }, this.t.online.you) : null;
    return el(
      'tr',
      { class: `${isMe ? 'me' : ''} ${kind}`.trim() },
      el('td', { class: 'place' }, String(rank)),
      el('td', { class: 'name' }, name, you),
      el('td', { class: 'number' }, String(coins))
    );
  }
}
