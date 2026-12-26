import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Account } from '../src/online/account';
import { Api, ApiError } from '../src/online/api';
import { Boards } from '../src/online/boards';
import { RankedRuns, type Delivery, type Ticket } from '../src/online/ranked';
import { Command } from '../src/sim/rules';
import { Session } from '../src/sim/session';

interface Request {
  path: string;
  method: string;
  body: Record<string, unknown>;
  headers: Record<string, string>;
}
type Answer = [status: number, content: unknown, headers?: Record<string, string>] | 'offline';

/** Answers like the server, or not at all. */
class FakeServer {
  readonly heard: Request[] = [];
  answers: Record<string, (request: Request) => Answer> = {};

  readonly fetch = ((url: string, init: RequestInit) => {
    const request: Request = {
      path: url.replace('/api/v1', ''),
      method: init.method!,
      body: JSON.parse((init.body as string | undefined) ?? '{}') as Record<string, unknown>,
      headers: init.headers as Record<string, string>
    };
    this.heard.push(request);
    const answer = this.answers[request.path.split('?')[0]!]?.(request) ?? [404, refusal('not_found')];
    if (answer === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
    const [status, content, headers] = answer;
    const isText = typeof content === 'string';
    return Promise.resolve(new Response(status === 204 ? null : isText ? content : JSON.stringify(content), { status, headers }));
  }) as typeof fetch;

  count = (path: string) => this.heard.filter(request => request.path === path).length;
}

const refusal = (code: string, fields: object[] = []) => ({ error: { code, message: '', fields } });
const signedIn = (expires = 900) => ({ access_token: 'short', refresh_token: null, expires_in: expires, player_id: 'p1', display_name: 'Aina' });

class MemoryStorage {
  readonly values = new Map<string, string>();
  getItem = (key: string) => this.values.get(key) ?? null;
  setItem = (key: string, value: string) => void this.values.set(key, value);
  removeItem = (key: string) => void this.values.delete(key);
}

describe('playing online', () => {
  let server: FakeServer;
  let account: Account;
  let storage: MemoryStorage;
  let time: number;
  /** Opens the page again: the memory is empty, the storage and the cookies are not. */
  const visit = () => new Account(new Api('/api/v1', server.fetch), storage as unknown as Storage, () => time);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
    server = new FakeServer();
    storage = new MemoryStorage();
    time = 1000;
    account = visit();
    server.answers['/auth/login'] = () => [200, signedIn()];
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps no token where a script or another program can read it', async () => {
    await account.signIn('aina', 'a long password');
    expect(account.player).toEqual({ id: 'p1', name: 'Aina' });
    expect(server.heard[0]!.headers['X-Token-Store']).toBe('cookie');
    expect([...storage.values]).toEqual([['moverush.member.1', '1']]);
  });

  it('takes up the session of the last visit, and asks nothing for a guest', async () => {
    await visit().restore();
    expect(server.heard).toEqual([]);
    await account.signIn('aina', 'a long password');
    server.answers['/auth/refresh'] = () => [200, signedIn()];
    server.answers['/me'] = () => [200, { id: 'p1', display_name: 'Aina' }];
    const later = visit();
    await later.restore();
    expect(later.player).toEqual({ id: 'p1', name: 'Aina' });
    server.answers['/auth/logout'] = () => [204, null];
    await later.signOut();
    const last = visit();
    const { length } = server.heard;
    await last.restore();
    expect([last.player, server.heard.length]).toEqual([null, length]);
  });

  it('takes up the session later when the page opened without a connection', async () => {
    await account.signIn('aina', 'a long password');
    const later = visit();
    server.answers['/auth/refresh'] = () => 'offline';
    await later.restore();
    expect(later.player).toBeNull();
    server.answers['/auth/refresh'] = () => [200, signedIn()];
    server.answers['/me'] = () => [200, { id: 'p1', display_name: 'Aina' }];
    await later.restore();
    expect(later.player).toEqual({ id: 'p1', name: 'Aina' });
    const { length } = server.heard;
    await later.restore();
    expect(server.heard.length).toBe(length);
  });

  it('ends the session on the server later when somebody signs out without a connection', async () => {
    await account.signIn('aina', 'a long password');
    server.answers['/auth/logout'] = () => 'offline';
    await account.signOut();
    expect(account.player).toBeNull();
    const later = visit();
    server.answers['/auth/refresh'] = () => [200, signedIn()];
    server.answers['/auth/logout'] = () => [204, null];
    await later.restore();
    expect([later.player, server.heard.at(-1)!.path, storage.values.size]).toEqual([null, '/auth/logout', 0]);
  });

  it('deletes the account only with the right password', async () => {
    await account.signIn('aina', 'a long password');
    server.answers['/me/data'] = ({ body }) => (body.password === 'right' ? [204, null] : [403, refusal('invalid_credentials')]);
    await expect(account.remove('wrong')).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect(account.player).not.toBeNull();
    await account.remove('right');
    expect(account.player).toBeNull();
  });

  it('renews the session once for everybody who waits', async () => {
    await account.signIn('aina', 'a long password');
    server.answers['/auth/refresh'] = () => [200, signedIn()];
    server.answers['/me'] = () => [200, { id: 'p1' }];
    time += 880;
    await Promise.all([account.call('/me'), account.call('/me'), account.call('/me')]);
    expect(server.count('/auth/refresh')).toBe(1);
    expect(server.count('/me')).toBe(3);
  });

  it('stays signed in when the connection breaks and leaves when the server says so', async () => {
    await account.signIn('aina', 'a long password');
    time += 880;
    server.answers['/auth/refresh'] = () => 'offline';
    await expect(account.call('/me')).rejects.toMatchObject({ failure: 'unreachable' });
    expect(account.player).not.toBeNull();
    server.answers['/auth/refresh'] = () => [401, refusal('invalid_refresh_token')];
    await expect(account.call('/me')).rejects.toMatchObject({ failure: 'signed-out' });
    expect(account.player).toBeNull();
  });

  it('takes only an answer in the form of the server for a decision', async () => {
    const api = new Api('/api/v1', server.fetch);
    const cases: [Answer, string][] = [
      ['offline', 'unreachable'],
      [[403, '<html>Hotel sign-in</html>'], 'unreachable'],
      [[200, '<html>Hotel sign-in</html>'], 'unreachable'],
      [[503, refusal('busy')], 'unreachable'],
      [[429, refusal('too_many_requests'), { 'Retry-After': '7' }], 'unreachable'],
      [[409, refusal('update_required')], 'refused'],
      [[401, refusal('not_authenticated')], 'signed-out']
    ];
    for (const [answer, failure] of cases) {
      server.answers['/x'] = () => answer;
      const error = await api.call('/x').catch((caught: unknown) => caught as ApiError);
      expect(error).toMatchObject({ failure });
      if (answer[0] === 429) expect((error as ApiError).retryAfter).toBe(7);
    }
  });

  describe('a ranked run', () => {
    let runs: RankedRuns;
    let deliveries: Delivery[];
    let ticket: Ticket;
    const session = () => {
      const run = new Session(5);
      run.press(Command.PaceStart);
      run.advance(0.11);
      run.press(Command.Left);
      return run;
    };
    const outcome = { status: 'accepted', coins: 12, rank: 3, personal_best: true };

    beforeEach(async () => {
      runs = new RankedRuns(account, storage as unknown as Storage, '1.0.0', () => time);
      deliveries = [];
      runs.onDelivery = (_, delivery) => deliveries.push(delivery);
      server.answers['/runs/start'] = () => [201, { run_id: 'r1', ticket: 't', expires_at: '2026-12-26T10:00:00Z', challenge: { seed: 77 } }];
      await account.signIn('aina', 'a long password');
      ticket = await runs.start('motion');
    });

    it('is played on the course of the week and handed in with every command', async () => {
      expect(ticket.seed).toBe(77);
      server.answers['/runs/r1/finish'] = () => [200, outcome];
      runs.submit(ticket, session());
      await vi.advanceTimersByTimeAsync(0);
      expect(server.heard.at(-1)!.body).toMatchObject({
        ticket: 't',
        ruleset_version: 2,
        events: [
          { seq: 1, tick: 0, kind: 'pace_start' },
          { seq: 2, tick: 5, kind: 'lane_left' }
        ]
      });
      expect(deliveries).toEqual([{ state: 'counted', outcome: { status: 'accepted', coins: 12, rank: 3, isBest: true } }]);
      expect(runs.count).toBe(0);
    });

    it('waits without a connection, survives a restart and is sent once', async () => {
      server.answers['/runs/r1/finish'] = () => 'offline';
      runs.submit(ticket, session());
      await vi.advanceTimersByTimeAsync(7000);
      expect(deliveries.every(({ state }) => state === 'waiting')).toBe(true);
      const later = new RankedRuns(account, storage as unknown as Storage, '1.0.0', () => time);
      expect(later.count).toBe(1);
      server.answers['/runs/r1/finish'] = () => [200, outcome];
      await Promise.all([later.deliver(), later.deliver()]);
      expect(later.count).toBe(0);
      const sent = server.count('/runs/r1/finish');
      await vi.advanceTimersByTimeAsync(120000);
      expect(server.count('/runs/r1/finish')).toBe(sent);
    });

    it('waits when the server asks for patience and ends with a real refusal', async () => {
      server.answers['/runs/r1/finish'] = () => [409, refusal('run_too_early')];
      runs.submit(ticket, session());
      await vi.advanceTimersByTimeAsync(0);
      expect(runs.count).toBe(1);
      server.answers['/runs/r1/finish'] = () => [410, refusal('run_expired')];
      await vi.advanceTimersByTimeAsync(2000);
      expect(deliveries.at(-1)).toEqual({ state: 'refused', code: 'run_expired' });
      expect(runs.count).toBe(0);
    });

    it('is sent all the same when the browser has no room to keep it', async () => {
      storage.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
      server.answers['/runs/r1/finish'] = () => [200, outcome];
      runs.submit(ticket, session());
      await vi.advanceTimersByTimeAsync(0);
      expect(deliveries.map(({ state }) => state)).toEqual(['counted']);
      expect(runs.count).toBe(0);
    });

    it('waits as long as the server asks for', async () => {
      server.answers['/runs/r1/finish'] = () => [429, refusal('rate_limited'), { 'Retry-After': '30' }];
      runs.submit(ticket, session());
      await vi.advanceTimersByTimeAsync(29000);
      expect(server.count('/runs/r1/finish')).toBe(1);
      await vi.advanceTimersByTimeAsync(2000);
      expect(server.count('/runs/r1/finish')).toBe(2);
    });

    it('is not sent by somebody else who signs in', async () => {
      server.answers['/runs/r1/finish'] = () => 'offline';
      runs.submit(ticket, session());
      await vi.advanceTimersByTimeAsync(0);
      const before = server.count('/runs/r1/finish');
      server.answers['/auth/login'] = () => [200, { ...signedIn(), player_id: 'p2' }];
      await account.signIn('badrul', 'another password');
      await runs.deliver();
      expect(server.count('/runs/r1/finish')).toBe(before);
      expect(runs.count).toBe(0);
    });

    it('is given up after a day without a server', async () => {
      server.answers['/runs/r1/finish'] = () => 'offline';
      runs.submit(ticket, session());
      await vi.advanceTimersByTimeAsync(0);
      time += 86401;
      await runs.deliver();
      expect(runs.count).toBe(0);
    });
  });

  it('shows the own place below the board and cleans the names of others', async () => {
    await account.signIn('aina', 'a long password');
    const row = (rank: number, display_name: string) => ({ rank, display_name, coins: 100 - rank });
    server.answers['/leaderboards'] = () => [200, { items: [row(1, 'Bad\u202Erul'), row(2, 'Chong')] }];
    server.answers['/leaderboards/me'] = () => [200, { me: row(14, 'Aina') }];
    const boards = new Boards(new Api('/api/v1', server.fetch), account);
    const board = await boards.read('motion', 'week');
    expect(board.entries.map(({ name }) => name)).toEqual(['Badrul', 'Chong']);
    expect(board.me).toMatchObject({ rank: 14, isMe: true });
    server.answers['/leaderboards/me'] = () => [200, { me: row(2, 'Chong') }];
    expect((await boards.read('motion', 'week')).me).toBeNull();
  });

  it('knows when the week ends', async () => {
    server.answers['/challenges/current'] = () => [200, { ends_at: '2026-12-28T00:00:00Z' }];
    const boards = new Boards(new Api('/api/v1', server.fetch), account);
    expect((await boards.end()).getTime()).toBe(Date.UTC(2026, 11, 28));
    server.answers['/challenges/current'] = () => [200, {}];
    await expect(boards.end()).rejects.toThrow('no end of the week');
  });
});
