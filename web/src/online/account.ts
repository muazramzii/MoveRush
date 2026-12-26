import { ApiError, type Api, type Call } from './api';

export interface Player {
  readonly id: string;
  readonly name: string;
}

interface Tokens {
  readonly access_token: string;
  readonly expires_in: number;
}

interface SignedIn extends Tokens {
  readonly player_id: string;
  readonly display_name: string;
}

/** Says that somebody was signed in here. Guests never cause a request. */
const MEMBER = 'moverush.member.1';
/** The player left without a connection, so the server still has to end the session. */
const OWED = 'signed out';
/** Renewed this many seconds before the end, so that no request arrives with an old one. */
const MARGIN = 60;

/**
 * Who plays. The short-lived token stays in memory. The long-lived one is in a cookie that scripts on
 * the page cannot read, so nothing secret is ever in the storage of the browser.
 */
export class Account {
  player: Player | null = null;
  onChange: () => void = () => undefined;
  private token = '';
  private validUntil = 0;
  private renewal: Promise<void> | null = null;

  constructor(
    private readonly api: Api,
    private readonly storage: Storage | null = null,
    private readonly now: () => number = () => Date.now() / 1000
  ) {}

  /** Takes up the session of the last visit. May be asked again, for example when the connection is back. */
  async restore(): Promise<void> {
    if (this.player) return;
    try {
      const memory = this.storage?.getItem(MEMBER);
      if (!memory) return;
      await this.renew();
      if (memory === OWED) {
        await this.signOut();
        return;
      }
      const { id, display_name: name } = await this.call<{ id: string; display_name: string }>('/me');
      this.enter({ id, name });
    } catch {
      this.token = '';
    }
  }

  async register(username: string, password: string, name: string): Promise<void> {
    this.accept(await this.api.call<SignedIn>('/auth/register', { method: 'POST', body: { username, password, display_name: name } }));
  }

  async signIn(username: string, password: string): Promise<void> {
    this.accept(await this.api.call<SignedIn>('/auth/login', { method: 'POST', body: { username, password } }));
  }

  async signOut(): Promise<void> {
    const isOwed = await this.call('/auth/logout', { method: 'POST' }).then(
      () => false,
      (error: unknown) => error instanceof ApiError && error.failure === 'unreachable'
    );
    // Signed out here in any case.
    this.leave();
    if (isOwed) this.remember(OWED);
  }

  /** Deletes the account with everything that belongs to it. */
  async remove(password: string): Promise<void> {
    await this.call('/me/data', { method: 'DELETE', body: { password } });
    this.leave();
  }

  /** A call in the name of the player. */
  async call<T>(path: string, call: Call = {}): Promise<T> {
    if (!this.token || this.now() > this.validUntil - MARGIN) await this.renew();
    return this.api.call<T>(path, { ...call, token: this.token }).catch((error: unknown) => {
      if (error instanceof ApiError && error.failure === 'signed-out') this.leave();
      throw error;
    });
  }

  /** The long-lived token works once, so everybody waits for the same renewal. */
  private renew(): Promise<void> {
    this.renewal ??= alone(() => this.api.call<Tokens>('/auth/refresh', { method: 'POST', body: {}, outlivesPage: true }))
      .then(tokens => this.keep(tokens))
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.failure !== 'unreachable') this.leave();
        throw error;
      })
      .finally(() => (this.renewal = null));
    return this.renewal;
  }

  private accept(answer: SignedIn): void {
    this.keep(answer);
    this.enter({ id: answer.player_id, name: answer.display_name });
  }

  private keep({ access_token, expires_in }: Tokens): void {
    this.token = access_token;
    this.validUntil = this.now() + expires_in;
  }

  private enter(player: Player): void {
    this.remember('1');
    this.player = player;
    this.onChange();
  }

  private leave(): void {
    this.remember(null);
    this.token = '';
    if (!this.player) return;
    this.player = null;
    this.onChange();
  }

  private remember(state: string | null): void {
    try {
      if (state) this.storage?.setItem(MEMBER, state);
      else this.storage?.removeItem(MEMBER);
    } catch {
      // Then the player signs in again next time.
    }
  }
}

/** Two tabs that renew at the same time would use one token twice, which looks like a theft. */
const alone = <T>(work: () => Promise<T>): Promise<T> => ('locks' in navigator ? navigator.locks.request('moverush.renewal', work) : work());
