# Running with Docker

Docker runs the game in the browser, the API and its database. Docker Desktop, or Docker Engine with
Compose, is the only requirement.

## The game alone

```powershell
docker build -t moverush-web web
docker run --rm -p 127.0.0.1:5180:8080 moverush-web
```

Then open <http://localhost:5180>. The camera belongs to the browser, not to the container: the container only
hands out files, and no picture reaches it. Browsers give a camera to `localhost` and to HTTPS addresses only.

Without the server the weekly challenge says that the leaderboard cannot be reached. Everything else works.

## Everything

Windows:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/server.ps1 init
powershell -ExecutionPolicy Bypass -File scripts/server.ps1 up
powershell -ExecutionPolicy Bypass -File scripts/server.ps1 smoke
```

Linux and macOS use `sh scripts/server.sh` with the same commands.

`init` writes `.env` with random secrets and never overwrites an existing one. The API listens on
<http://127.0.0.1:8420> and the game on <http://localhost:5180>. The database has no port on the host.
The game's container passes on `/api/v1/` to the API, so the page needs only its own address. `API_URL` sets the
way.

| Command | Effect |
| --- | --- |
| `up`, `down` | Build and start, or stop. `down` keeps the data |
| `status`, `logs` | State of the services and recent logs |
| `smoke`, `smoke --full` | Check from the outside; the full version plays a 120 second run |
| `backup`, `restore FILE` | Write or load a dump in `backups/` |

Never add `-v` to `docker compose down`: it deletes the database.

`restore` replaces the current data. A damaged file is refused, and the old data stays. A restore also brings back accounts that were deleted after the
backup was made, so keep backups only as long as the deletion promise to players allows.

## Reaching it from a TV or phone

Set `MOVERUSH_BIND=0.0.0.0` in `.env`, run `up` again and use the computer's network address. This
is plain HTTP and only acceptable on a trusted home network.

## Tests

```powershell
docker run -d --name moverush-test-db --tmpfs /var/lib/postgresql/data -e POSTGRES_USER=moverush -e POSTGRES_PASSWORD=local-test-only -e POSTGRES_DB=moverush_test -p 127.0.0.1:55432:5432 postgres:17-alpine
```

Then, in `server/` with Python 3.12, install `requirements-dev.txt` and run `pytest`. The suite
empties its database and refuses any whose name does not end in `_test`.

## Before a public server

None of this has been done, and no public server exists.

- A reverse proxy with HTTPS, and `FORWARDED_ALLOW_IPS` set to it, or all players share one limit.
- Secrets from the host's secret store, scheduled backups with a tested restore, and monitoring of
  `/health/ready`.
- A shared store for rate limits before running more than one API process.
- A decision about password recovery: accounts have no email address, so a lost password cannot be
  reset.
- Legal and privacy review, above all if children can sign up.
