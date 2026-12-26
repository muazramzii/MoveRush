# API

Base path `/api/v1`, JSON only. Set `MOVERUSH_EXPOSE_DOCS=true` for the generated description at
`/docs`. The game stays fully playable without any of this.

## Endpoints

| Method and path | Purpose | Sign-in |
| --- | --- | --- |
| GET `/health/live`, `/health/ready` | Process and database checks, outside `/api/v1` | No |
| POST `/auth/register`, `/auth/login`, `/auth/refresh` | Local accounts | No |
| POST `/auth/logout` | End this device's session | Yes |
| GET, PATCH `/me` | Profile: display name, country, leaderboard visibility | Yes |
| GET, DELETE `/me/data` | Export everything, or delete the account (asks for the password) | Yes |
| GET `/challenges/current` | This week's challenge and seed | No |
| POST `/runs/start` | Ticket for one ranked attempt | Yes |
| POST `/runs/{run_id}/finish` | Submit the commands | Yes |
| GET `/runs/{run_id}`, `/me/runs` | One run, or the history | Yes |
| GET `/leaderboards` | Weekly or all-time board, by division and country | No |
| GET `/leaderboards/me` | Own rank with three neighbours on each side | Yes |
| GET `/me/progress`, `/me/inventory` | Level, wallet and cosmetics | Yes |
| POST `/me/equipment` | Wear or remove an owned cosmetic | Yes |
| GET `/missions`, POST `/missions/{mission_id}/claim` | Weekly missions | Yes |

## Errors

```json
{"error": {"code": "run_expired", "message": "...", "request_id": "..."}}
```

`code` is stable and meant for translation. Invalid fields are named under `fields`, never with
their value. 429 and 503 carry `Retry-After`. Signed-in calls share 120 requests a minute per account.

## Sign-in

- The access token lasts 15 minutes and goes into `Authorization: Bearer`.
- The refresh token lasts 30 days and works once. Each refresh returns a new pair. Using an old one
  again ends the session, because a copy must exist.
- The client must run one refresh at a time and must not store tokens in PlayerPrefs or logs.
- A browser sends `X-Token-Store: cookie` with every call under `/auth`. The refresh token then travels in the
  cookie `moverush_session`, which scripts cannot read, and `refresh_token` in the answer is `null`. Without
  the header the cookie is ignored.

## A ranked run

1. `POST /runs/start` with `division`, `ruleset_version` and `client_build`. Keep `run_id` and
   `ticket`.
2. Play the course for `challenge.seed`.
3. `POST /runs/{run_id}/finish`:

```json
{
  "ticket": "...",
  "ruleset_version": 2,
  "client_coins": 214,
  "events": [
    {"seq": 1, "tick": 4, "kind": "pace_start"},
    {"seq": 2, "tick": 62, "kind": "lane_left"}
  ]
}
```

`kind` is `lane_left`, `lane_right`, `jump`, `slide`, `slide_end`, `pace_start` or `pace_stop`. Limits: 2,000
events, four per tick, ticks 0 to 5,999, 256 KiB per request.

The server replays the events and counts the coins. `client_coins` is optional and only used to
notice when the two implementations disagree.

The first hit ends a run ([rules](COIN_SPRINT_RULES.md)), so a run can be sent as soon as it is over. `hits`
is 0 or 1. `best_combo` equals `cleared`; the two differ only in results of ruleset 1.

| Outcome | Meaning |
| --- | --- |
| `accepted` | Ranked and rewarded |
| `unranked` | More body movements per second than a person can make; not ranked, no accusation |
| `rejected` | The events contradict each other, for example time running backwards or a movement after the hit that ended the run |

| Error | Meaning |
| --- | --- |
| 409 `run_too_early` | The run would have lasted longer than the time since its start; send it again later |
| 409 `run_already_finished` | A different result exists for this run |
| 409 `update_required` | The game version uses another ruleset |
| 410 `run_expired` | The ticket is older than 30 minutes, or the rules have changed since |

Sending the same run again returns the stored result, so retries after a lost connection are safe.

## Weeks

A week starts on Monday 00:00 in Kuala Lumpur. A run belongs to the week it was started in, so the
previous board can still change for up to 30 minutes. Old boards stay available through
`challenge_id`. All-time boards compare runs on different courses of the same ruleset.

## Paging

Pass `next_cursor` back as `cursor`. Board pages are cut by rank, so an entry can appear twice or be
missed if ranks change between two requests.

## Browser client

`web/src/online` is the client of the [browser game](../web/README.md).

| Part | Does |
| --- | --- |
| `Api` | One request with a timeout. Only an answer in the shape above is a decision |
| `Account` | Signs in and out, takes up the last session, one token renewal for all callers and all tabs |
| `RankedRuns` | Ticket, then a waiting list in the browser that survives closing the page |
| `Boards` | The first ten places, and the player's own |
| `Challenge` | Connects them with the screens |

The camera plays in the division `motion`, with raised hands instead of jumps in `motion_assisted`, and the
keyboard in `keyboard`. A run that was paused for more than a minute, or steered with keys in front of the camera,
is not handed in, and the result says why.

## Game client

`MoveRush.Network` is the client. It has no engine reference, so the same code runs in Unity and
against a real server in CI. It is not connected to a screen yet.

| Part | Does |
| --- | --- |
| `HttpClientTransport` | One request, with a timeout and a size limit. No redirects, no cookies |
| `ApiChannel` | Turns answers into objects or an `ApiException`. Repeats reading, never changes |
| `AuthSession` | Signs in and out. All callers share one token renewal |
| `RankedRunService`, `SubmissionOutbox` | Ticket, then a waiting list that survives restarts |
| `LeaderboardService` | Boards, with the last known page marked as old while offline |

What the game can do about a failure follows from `ApiException.Kind`. `Code` is the key for the
translated message.

- **Decisions and accidents are kept apart.** Only an error in the shape above is a decision. A hotel
  sign-in page that answers 403 does not cost a player their run.
- **Runs are sent until the server decides.** Pauses grow from 2 to 60 seconds, and to 10 minutes
  after the ticket has ended. The server returns the stored result if only its answer got lost.
  After a day without contact a run is given up. At most 20 wait.
- **Runs wait for their player.** Someone else who signs in on the same computer does not send them.
- **The server's count replaces the one on the screen.** Until then the screen must say "provisional".
- **Logs** hold method, path, time and error code. `ApiCallRecord` has no field for anything else.

Tokens stay in memory, so players sign in again after a restart. The waiting list is a plain file.
It holds the ticket of the run, which is worthless without the account and ends after 30 minutes.

To test against a running server:

```sh
MOVERUSH_TEST_SERVER=http://127.0.0.1:8420 dotnet test tools/SimulationTests --filter TestCategory=LiveServer
```

This creates accounts, plays one run of two minutes, and removes the accounts again.
