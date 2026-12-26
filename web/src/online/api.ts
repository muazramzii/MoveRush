/** Why a call brought no result. */
export type Failure =
  /** The server did not decide: no connection, too busy, or an answer from something else on the way. */
  | 'unreachable'
  /** The server decided against it. The code says why. */
  | 'refused'
  | 'signed-out';

export class ApiError extends Error {
  constructor(
    readonly failure: Failure,
    readonly code = '',
    /** Seconds to wait, when the server named a time. */
    readonly retryAfter = 0,
    readonly fields: readonly string[] = []
  ) {
    super(code || failure);
  }
}

export interface Call {
  readonly method?: 'GET' | 'POST' | 'DELETE';
  readonly body?: object;
  readonly token?: string;
  /** Finishes even when the player closes the page, because the answer replaces a token. */
  readonly outlivesPage?: boolean;
}

const TIMEOUT = 10000;

interface Refusal {
  error?: { code?: unknown; fields?: { path?: unknown }[] };
}

/** One request to the game's own server. Pictures and poses have no way into it. */
export class Api {
  constructor(
    private readonly base = '/api/v1',
    private readonly send: typeof fetch = (...request) => fetch(...request)
  ) {}

  async call<T>(path: string, { method = 'GET', body, token, outlivesPage = false }: Call = {}): Promise<T> {
    // A header of our own cannot be sent by a form or a link on another site.
    const headers: Record<string, string> = { 'X-Token-Store': 'cookie' };
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const answer = await this.send(this.base + path, {
      method,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      keepalive: outlivesPage,
      signal: AbortSignal.timeout(TIMEOUT),
      ...(body ? { body: JSON.stringify(body) } : {})
    }).catch(() => {
      throw new ApiError('unreachable');
    });
    if (answer.status === 204) return undefined as T;
    const content = (await answer.json().catch(() => null)) as unknown;
    if (answer.ok && content !== null) return content as T;
    throw refusalOf(answer, content as Refusal | null);
  }
}

function refusalOf(answer: Response, content: Refusal | null): ApiError {
  const code = content?.error?.code;
  const wait = Number(answer.headers.get('Retry-After')) || 0;
  // Only the server's own form is a decision. A sign-in page of a hotel must not cost anybody a run.
  if (typeof code !== 'string' || answer.status >= 500 || answer.status === 429) return new ApiError('unreachable', typeof code === 'string' ? code : '', wait);
  const fields = (content?.error?.fields ?? []).map(field => String(field.path));
  return new ApiError(answer.status === 401 ? 'signed-out' : 'refused', code, wait, fields);
}
