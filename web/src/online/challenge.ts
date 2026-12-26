import type { Session } from '../sim/session';
import { accountScreen, explain, type AccountForm } from '../ui/account-screen';
import { BoardScreen } from '../ui/board-screen';
import { el } from '../ui/dom';
import type { Strings } from '../ui/strings';
import { Account } from './account';
import { Api } from './api';
import { Boards, type Scope } from './boards';
import { RankedRuns, type Delivery, type Division, type Ticket } from './ranked';

export interface ChallengeWishes {
  readonly text: () => Strings;
  readonly show: (name: string, screen: HTMLElement) => void;
  readonly home: () => void;
  /** Begins a run for the board. The seed is in the ticket. */
  readonly run: (input: 'camera' | 'keyboard') => void;
  /** The board for runs with the camera, which depends on how the player jumps. */
  readonly bodyDivision: () => Division;
}

/** The challenge of the week. It is the only part of the game that talks to a server. */
export class Challenge {
  /** Belongs to the next or the present run. Without one, a run is just for fun. */
  ticket: Ticket | null = null;
  readonly account: Account;
  private readonly runs: RankedRuns;
  private readonly boards: Boards;
  private readonly note = el('p', { class: 'notice', attr: { role: 'status' } });
  private screen: BoardScreen | null = null;
  private division: Division = 'motion';
  private scope: Scope = 'week';
  private asked = 0;
  private lastRun = '';
  private lastCoins = 0;

  constructor(
    storage: Storage | null,
    private readonly wishes: ChallengeWishes,
    api = new Api()
  ) {
    this.account = new Account(api, storage);
    this.runs = new RankedRuns(this.account, storage, __VERSION__);
    this.boards = new Boards(api, this.account);
    this.runs.onDelivery = (run, delivery) => run === this.lastRun && this.report(delivery);
    this.account.onChange = () => {
      this.screen?.welcome(this.account.player?.name ?? null);
      void this.runs.deliver();
    };
    window.addEventListener('online', () => void this.account.restore().then(() => this.runs.deliver()));
    void this.account.restore();
  }

  private get t(): Strings {
    return this.wishes.text();
  }

  /** The page with the board. */
  open(): void {
    this.leave();
    this.division = this.wishes.bodyDivision();
    this.screen = new BoardScreen(this.t, {
      runCamera: () => void this.start('camera'),
      runKeyboard: () => void this.start('keyboard'),
      choose: (division, scope) => {
        this.division = division;
        this.scope = scope;
        void this.load();
      },
      signIn: () => this.ask('sign-in'),
      signOut: () => void this.account.signOut(),
      deleteAccount: () => this.ask('delete'),
      home: this.wishes.home
    });
    this.screen.welcome(this.account.player?.name ?? null);
    void this.account.restore();
    this.wishes.show('challenge', this.screen.root);
    void this.load();
    const { screen } = this;
    // Without an answer the line stays away. The board already says that the server is missing.
    this.boards
      .end()
      .then(end => screen.until(end))
      .catch(() => undefined);
  }

  /** From here on, runs are for fun again. */
  leave(): void {
    this.ticket = null;
    this.screen = null;
    this.asked++;
  }

  /** Gets a ticket for the next attempt. Every attempt needs its own. */
  async prepare(input: 'camera' | 'keyboard'): Promise<boolean> {
    const asked = ++this.asked;
    this.say(this.t.online.getting);
    try {
      const ticket = await this.runs.start(input === 'keyboard' ? 'keyboard' : this.wishes.bodyDivision());
      // The player may have gone elsewhere while the server was thinking.
      if (asked !== this.asked) return false;
      this.ticket = ticket;
      this.say('');
      return true;
    } catch (error) {
      if (asked !== this.asked) return false;
      const { online } = this.t;
      const text = explain(online, error);
      this.say(text === online.errors.unreachable ? online.noTicket : text);
      return false;
    }
  }

  /** Hands in the run that has just ended, and returns the line that tells what became of it. */
  finish(session: Session): HTMLElement | null {
    const { ticket, t } = this;
    if (!ticket) return null;
    if (ticket.runId === this.lastRun) return this.note;
    this.lastRun = ticket.runId;
    this.lastCoins = session.run.coins;
    if (session.issue) {
      this.say(t.online.issues[session.issue]);
    } else {
      this.say(t.online.provisional);
      this.runs.submit(ticket, session);
    }
    return this.note;
  }

  private async start(input: 'camera' | 'keyboard'): Promise<void> {
    if (await this.prepare(input)) this.wishes.run(input);
  }

  private async load(): Promise<void> {
    const { screen, division, scope } = this;
    screen?.load(division, scope);
    const isCurrent = () => screen === this.screen && division === this.division && scope === this.scope;
    try {
      const board = await this.boards.read(division, scope);
      if (isCurrent()) screen?.show(board);
    } catch {
      if (isCurrent()) screen?.fail(() => void this.load());
    }
  }

  private ask(kind: AccountForm): void {
    const { account } = this;
    const other = kind === 'delete' ? null : () => this.ask(kind === 'register' ? 'sign-in' : 'register');
    const send = async ({ username, password, displayName }: { username: string; password: string; displayName: string }) => {
      if (kind === 'register') await account.register(username, password, displayName);
      else if (kind === 'sign-in') await account.signIn(username, password);
      else await account.remove(password);
      this.open();
    };
    this.wishes.show('account', accountScreen(this.t, kind, send, other, () => this.open()));
  }

  private report(delivery: Delivery): void {
    const { online } = this.t;
    if (delivery.state === 'waiting') {
      this.say(online.waits);
    } else if (delivery.state === 'refused') {
      this.say(`${online.notRanked} ${online.errors[delivery.code] ?? ''}`.trim());
    } else {
      const { status, rank, isBest, coins } = delivery.outcome;
      const place = status === 'accepted' ? this.placeOf(rank, isBest, coins) : online.notRanked;
      this.say(coins === this.lastCoins ? place : `${place} ${online.recounted(coins)}`);
    }
  }

  private placeOf(rank: number | null, isBest: boolean, coins: number): string {
    const { online } = this.t;
    if (coins === 0) return online.countedEmpty;
    if (rank === null) return online.countedHidden;
    return isBest ? online.countedBest(rank) : online.counted(rank);
  }

  private say(text: string): void {
    this.note.textContent = text;
    this.note.hidden = text === '';
    this.screen?.say(text);
  }
}
