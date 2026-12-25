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

## A ranked run

1. `POST /runs/start` with `division`, `ruleset_version` and `client_build`. Keep `run_id` and
   `ticket`.
2. Play the course for `challenge.seed`.
3. `POST /runs/{run_id}/finish`:

```json
{
  "ticket": "...",
  "ruleset_version": 1,
  "client_coins": 214,
  "events": [
    {"seq": 1, "tick": 4, "kind": "pace_start"},
    {"seq": 2, "tick": 62, "kind": "lane_left"}
  ]
}
```

`kind` is `lane_left`, `lane_right`, `jump`, `slide`, `pace_start` or `pace_stop`. Limits: 2,000
events, four per tick, ticks 0 to 5,999, 256 KiB per request.

The server replays the events and counts the coins. `client_coins` is optional and only used to
notice when the two implementations disagree.

| Outcome | Meaning |
| --- | --- |
| `accepted` | Ranked and rewarded |
| `unranked` | More body movements per second than a person can make; not ranked, no accusation |
| `rejected` | The events contradict each other, for example time running backwards |

| Error | Meaning |
| --- | --- |
| 409 `run_too_early` | The 120 seconds are not over; send it again later |
| 409 `run_already_finished` | A different result exists for this run |
| 409 `update_required` | The game version uses another ruleset |
| 410 `run_expired` | The ticket is older than 30 minutes |

Sending the same run again returns the stored result, so retries after a lost connection are safe.

## Weeks

A week starts on Monday 00:00 in Kuala Lumpur. A run belongs to the week it was started in, so the
previous board can still change for up to 30 minutes. Old boards stay available through
`challenge_id`. All-time boards compare runs on different courses of the same ruleset.

## Paging

Pass `next_cursor` back as `cursor`. Board pages are cut by rank, so an entry can appear twice or be
missed if ranks change between two requests.
