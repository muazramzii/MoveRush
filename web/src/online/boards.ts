import type { Account } from './account';
import type { Api } from './api';
import type { Division } from './ranked';

export type Scope = 'week' | 'all_time';

export interface Entry {
  readonly rank: number;
  readonly name: string;
  readonly coins: number;
  readonly isMe: boolean;
}

export interface Board {
  readonly entries: readonly Entry[];
  /** The place of the player when it is not among the entries. */
  readonly me: Entry | null;
}

interface EntryAnswer {
  rank: number;
  display_name: string;
  coins: number;
}

const SHOWN = 10;

export class Boards {
  constructor(
    private readonly api: Api,
    private readonly account: Account
  ) {}

  /** When the challenge of this week ends. */
  async end(): Promise<Date> {
    const { ends_at } = await this.api.call<{ ends_at: string }>('/challenges/current');
    const end = new Date(ends_at);
    if (Number.isNaN(end.getTime())) throw new Error('The server gave no end of the week.');
    return end;
  }

  async read(division: Division, scope: Scope): Promise<Board> {
    const choice = `division=${division}&scope=${scope}`;
    const [page, standing] = await Promise.all([
      this.api.call<{ items: EntryAnswer[] }>(`/leaderboards?${choice}&limit=${SHOWN}`),
      // The board is worth showing even when the own place cannot be read.
      this.account.player ? this.account.call<{ me: EntryAnswer | null }>(`/leaderboards/me?${choice}`).catch(() => null) : null
    ]);
    const mine = standing?.me ?? null;
    const entry = ({ rank, display_name, coins }: EntryAnswer): Entry => ({ rank, coins, name: plain(display_name), isMe: rank === mine?.rank && display_name === mine.display_name });
    const entries = page.items.map(entry);
    return { entries, me: mine && !entries.some(({ isMe }) => isMe) ? entry(mine) : null };
  }
}

/** Names come from other players. Marks that turn or hide text have no place on a board. */
const plain = (name: string) => name.replace(/[\p{Cc}\p{Cf}]/gu, '').slice(0, 40);
