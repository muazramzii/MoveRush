# Security

State on 25 December 2026. This is a self-assessment with automated tests, not an external audit.

## What ranked results do and do not prove

The server replays the player's commands on the course it issued, so a client cannot claim coins it
did not collect. It **cannot** prove that a person moved in front of a camera. A program that sends
perfect commands gets a perfect score, and the division is what the client says it is. Boards should
be treated as friendly competition, not as proof.

## Tested

| Threat | Protection |
| --- | --- |
| Invented totals | Unknown fields are refused; `client_coins` never becomes a result |
| Submitting twice, also in parallel | Row lock and primary key; six parallel requests give one result |
| Someone else's run or ticket | 404 for the wrong player, 403 for the wrong ticket |
| Finishing sooner than the run lasted, or after expiry | The replay gives the length of the run, checked against server time |
| Playing on after the hit that ended the run | A command after the hit makes the trace invalid |
| Oversized or malformed traces | Size, count, order and value limits |
| Forged, expired or unsigned tokens | Fixed algorithm, issuer, audience and key identifier |
| Stolen refresh token | Single use; reuse ends the session |
| Guessing passwords | Argon2id, attempts limited per address, same answer for unknown users |
| Names or password hashes in error logs | Unexpected database errors are logged without values |
| One account flooding the service | 120 requests a minute per account |
| Double rewards | Unique ledger key; five parallel claims pay once |
| Passwords or tokens over an open line | The client refuses http except on the same computer, and follows no redirects |
| Names that change the screen | The client removes tags and control characters from other players' names |
| Forgotten protection on a new endpoint | A test calls every endpoint without a token |

`security` in CI scans the full history for secrets, the locked packages for known vulnerabilities
and the image for serious findings that have a fix.

## Accounts in the browser game

| Promise | How it is kept | Checked by |
| --- | --- | --- |
| A script in the page cannot read the long-lived token | The refresh token is only in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie for `/api/v1/auth`. The access token is only in memory | Server tests, and a browser test that looks for tokens in the storage |
| Another site cannot use the cookie | `SameSite=Strict`, and the server only looks at it when the game sends the header `X-Token-Store` | Server test |
| The way to the server reaches nothing else | The page's server passes on `/api/v1/` to one fixed address, four methods and a short list of headers | Unit tests with a pretended server |
| A ranked run sends no pose | It hands in its ticket, the commands with their ticks and the counted coins | Browser test on the content |
| A guest is not known to the server | Without a sign-in only the public board is asked for, and only on its page | Browser test |

## Camera in the browser game

| Promise | How it is kept | Checked by |
| --- | --- | --- |
| The camera starts only after a click and the browser's own question | The game asks nowhere else | Browser test with a refused, missing and busy camera |
| Pictures and poses stay in the page | The page has no code that sends them, and its content policy blocks every other server | Browser test: no request at all during a run |
| Nothing is recorded | Each picture is closed once the model has read it. The browser keeps the settings, the own record, whether somebody was signed in, and ranked runs that still wait for the server | Browser test on the stored names |
| The camera is off outside a game | The main menu ends the stream. It stays on only between a run and the choice of the next world, when the player went there by hand. The screen shows its picture, and 45 seconds after the last person left it goes off | Browser tests |

## Known limits

- Behind the page's server all players share one address and so one limit for sign-ins. That suits a
  household. A public server needs the reverse proxy below.
- Rate limits are per process and per address. They slow abuse down; they do not stop a botnet.
- Accounts have no recovery path.
- Display names are checked for characters and reserved words, not for insults. There is no report
  function yet.
- Transport security depends on the reverse proxy, which does not exist yet.
