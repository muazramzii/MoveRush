import { Command, RULES } from '../sim/rules';
import type { Session, Trace } from '../sim/session';
import type { Account } from './account';
import { ApiError } from './api';

/** Boards that are kept apart, because their players do different things. */
export type Division = 'motion' | 'motion_assisted' | 'keyboard';

export interface Ticket {
  readonly runId: string;
  readonly ticket: string;
  readonly division: Division;
  readonly seed: number;
  readonly player: string;
  readonly expiresAt: number;
}

export interface Outcome {
  readonly status: 'accepted' | 'unranked' | 'rejected';
  readonly coins: number;
  readonly rank: number | null;
  readonly isBest: boolean;
}

interface Waiting extends Ticket {
  readonly trace: Trace;
  readonly coins: number;
  readonly since: number;
}

export type Delivery = { readonly state: 'waiting' } | { readonly state: 'refused'; readonly code: string } | { readonly state: 'counted'; readonly outcome: Outcome };

const KINDS: Record<Command, string> = {
  [Command.Left]: 'lane_left',
  [Command.Right]: 'lane_right',
  [Command.Jump]: 'jump',
  [Command.Duck]: 'slide',
  [Command.PaceStart]: 'pace_start',
  [Command.PaceStop]: 'pace_stop',
  [Command.DuckEnd]: 'slide_end'
};
const KEY = 'moverush.waiting.1';
const MOST = 20;
/** Seconds without contact after which a run is given up. */
const PATIENCE = 86400;
const FIRST_PAUSE = 2;
const LONGEST_PAUSE = 60;

interface TicketAnswer {
  run_id: string;
  ticket: string;
  expires_at: string;
  challenge: { seed: number };
}

interface OutcomeAnswer {
  status: Outcome['status'];
  coins: number;
  rank: number | null;
  personal_best: boolean;
}

/** Runs of the weekly challenge. A run that cannot be sent waits in the browser and is sent later. */
export class RankedRuns {
  /** Called when the server has decided about a run, or for the first time could not be reached. */
  onDelivery: (runId: string, delivery: Delivery) => void = () => undefined;
  private isSending = false;
  /** Runs that the browser has no room for. They wait as long as the page is open. */
  private unsaved: Waiting[] | null = null;
  private pause = FIRST_PAUSE;
  private timer = 0;

  constructor(
    private readonly account: Account,
    private readonly storage: Storage | null,
    private readonly build: string,
    private readonly now: () => number = () => Date.now() / 1000
  ) {}

  async start(division: Division): Promise<Ticket> {
    const { player } = this.account;
    if (!player) throw new ApiError('signed-out');
    const answer = await this.account.call<TicketAnswer>('/runs/start', {
      method: 'POST',
      body: { division, ruleset_version: RULES.version, client_build: this.build }
    });
    return {
      runId: answer.run_id,
      ticket: answer.ticket,
      division,
      seed: answer.challenge.seed,
      player: player.id,
      expiresAt: Date.parse(answer.expires_at) / 1000
    };
  }

  /** Hands in a finished run. It is stored first, so closing the page loses nothing. */
  submit(ticket: Ticket, session: Session): void {
    const { run, trace } = session;
    this.keep([...this.waiting.slice(1 - MOST), { ...ticket, trace, coins: run.coins, since: this.now() }]);
    this.pause = FIRST_PAUSE;
    void this.deliver();
  }

  get count(): number {
    return this.waiting.filter(run => run.player === this.account.player?.id).length;
  }

  /** Sends whatever waits for the player who is signed in. */
  async deliver(): Promise<void> {
    window.clearTimeout(this.timer);
    if (this.isSending || !this.account.player) return;
    this.isSending = true;
    try {
      for (let run = this.next(); run; run = this.next()) {
        const sent = run.runId;
        const delivery = await this.send(run);
        this.onDelivery(sent, delivery);
        if (delivery.state === 'waiting') {
          this.later();
          break;
        }
        this.keep(this.waiting.filter(other => other.runId !== sent));
        this.pause = FIRST_PAUSE;
      }
    } finally {
      this.isSending = false;
    }
  }

  private next(): Waiting | undefined {
    const fresh = this.waiting.filter(run => this.now() - run.since < PATIENCE);
    if (fresh.length < this.waiting.length) this.keep(fresh);
    return fresh.find(run => run.player === this.account.player?.id);
  }

  private async send({ runId, ticket, trace, coins }: Waiting): Promise<Delivery> {
    try {
      const answer = await this.account.call<OutcomeAnswer>(`/runs/${runId}/finish`, {
        method: 'POST',
        body: {
          ticket,
          ruleset_version: RULES.version,
          client_coins: coins,
          events: trace.map(([tick, command], index) => ({ seq: index + 1, tick, kind: KINDS[command] }))
        }
      });
      const { status, rank, personal_best: isBest } = answer;
      return { state: 'counted', outcome: { status, rank, isBest, coins: answer.coins } };
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      const isDecided = error.failure === 'refused' && error.code !== 'run_too_early';
      this.pause = Math.max(this.pause, error.retryAfter);
      return isDecided ? { state: 'refused', code: error.code } : { state: 'waiting' };
    }
  }

  private later(): void {
    this.timer = window.setTimeout(() => void this.deliver(), this.pause * 1000);
    this.pause = Math.min(this.pause * 2, LONGEST_PAUSE);
  }

  private get waiting(): Waiting[] {
    if (this.unsaved) return this.unsaved;
    try {
      const value: unknown = JSON.parse(this.storage?.getItem(KEY) ?? '[]');
      return Array.isArray(value) ? (value as Waiting[]) : [];
    } catch {
      return [];
    }
  }

  private keep(runs: readonly Waiting[]): void {
    this.unsaved = this.storage ? null : [...runs];
    try {
      this.storage?.setItem(KEY, JSON.stringify(runs));
    } catch {
      this.unsaved = [...runs];
    }
  }
}
