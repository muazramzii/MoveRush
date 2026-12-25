#!/usr/bin/env sh
# Local backend helper. Usage: scripts/server.sh init|up|down|status|logs|smoke|backup|restore FILE
set -eu
cd "$(dirname "$0")/.."

random() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }

case "${1:-}" in
  init)
    if [ -e .env ]; then echo ".env already exists and was left alone."; exit 0; fi
    umask 077
    sed -e "s/^MOVERUSH_DB_PASSWORD=$/MOVERUSH_DB_PASSWORD=$(random)/" \
        -e "s/^MOVERUSH_JWT_KEYS=$/MOVERUSH_JWT_KEYS=k1:$(random)/" .env.example > .env
    echo "Created .env with random secrets." ;;
  up) docker compose up -d --build --wait ;;
  down) docker compose down ;;
  status) docker compose ps ;;
  logs) docker compose logs --tail 100 api migrate ;;
  smoke) shift; docker compose exec -T api python - "$@" < scripts/smoke.py ;;
  backup)
    mkdir -p backups
    file="backups/moverush-$(date -u +%Y%m%dT%H%M%SZ).dump"
    # The redirect creates the file first, so it only gets its real name when the dump is complete.
    docker compose exec -T db pg_dump -U moverush -d moverush -Fc > "$file.part" || {
      rm -f "$file.part"
      exit 1
    }
    mv "$file.part" "$file"
    echo "$file" ;;
  restore)
    [ -f "${2:-}" ] || { echo "Give the backup file to restore." >&2; exit 2; }
    # Refuse an unreadable file before anything stops, and bring the API back if the load fails:
    # it runs in one transaction, so the old data is still there.
    docker compose exec -T db pg_restore --list < "$2" > /dev/null
    trap 'docker compose up -d --wait' EXIT
    docker compose stop api
    docker compose exec -T db pg_restore -U moverush -d moverush --clean --if-exists --single-transaction < "$2"
    trap - EXIT
    docker compose up -d --wait ;;
  *) echo "Usage: scripts/server.sh init|up|down|status|logs|smoke|backup|restore FILE" >&2; exit 2 ;;
esac
