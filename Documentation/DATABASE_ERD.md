# Database

PostgreSQL 17, migrated with Alembic. All times are stored with a time zone in UTC.

```mermaid
erDiagram
    players ||--o| local_credentials : "signs in with"
    players ||--o{ auth_sessions : has
    auth_sessions ||--o{ refresh_tokens : rotates
    challenge_rules ||--o{ challenges : defines
    seasons ||--o{ challenges : contains
    challenges ||--o{ run_sessions : "played in"
    players ||--o{ run_sessions : starts
    run_sessions ||--o| run_results : "ends in"
    players ||--o| player_progress : has
    players ||--o{ wallet_ledger : earns
    players ||--o{ player_inventory : owns
    cosmetics ||--o{ player_inventory : "is owned as"
    player_inventory ||--o| equipped_items : "is worn as"
    missions ||--o{ mission_progress : tracks
    seasons ||--o{ mission_progress : "counts per"
    players ||--o{ mission_progress : makes
```

## Guarantees kept by the database

| Rule | How |
| --- | --- |
| One result per run | `run_results.run_id` is the primary key; submissions lock the run row |
| One payout per event | Unique `(player_id, reason, source_event_id)` in `wallet_ledger` |
| One challenge per week and ruleset | Unique key; the first request of a week creates it |
| Only owned items can be worn | Composite foreign key into `player_inventory` |
| Deleting a player removes everything | Every player table cascades from `players` |

Rows are always locked in this order: run, account progress, mission progress.

The leaderboard is a query, not a table. Measured on the development machine with 10,000 players
and 50,000 runs in one week, median of 15: first page 71 ms, own rank 76 ms.

## Not stored

Email addresses, real names, camera images, body landmarks, health data, and the submitted events
themselves. Only a digest of the events is kept, to recognise a repeated submission.

Tables for friends, rooms and reports do not exist yet because nothing uses them.
