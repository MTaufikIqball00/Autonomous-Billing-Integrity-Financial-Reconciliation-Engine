#!/usr/bin/env bash
set -euo pipefail

# Coordinated backup and restore for ABIFR PostgreSQL + immutable storage blobs.
# Usage:
#   ./scripts/backup.sh backup [out_dir]
#   ./scripts/backup.sh restore <snapshot_dir>

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -f ".env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

PG_HOST="${POSTGRES_HOST:-127.0.0.1}"
PG_PORT="${POSTGRES_PORT:-14543}"
PG_USER="${POSTGRES_USER:-abifr}"
PG_DB="${POSTGRES_DB:-abifr}"
STORAGE_DIR="${STORAGE_DIR:-${ROOT_DIR}/storage}"
ACTION="${1:-backup}"

case "$ACTION" in
  backup)
    OUT_DIR="${2:-./backups}"
    STAMP="$(date -u +%Y%m%d-%H%M%S)"
    TARGET="${OUT_DIR}/abifr-backup-${STAMP}"
    mkdir -p "$TARGET"

    PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_dump \
      -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d "$PG_DB" \
      --clean --if-exists -f "${TARGET}/database.sql"

    if [[ -d "$STORAGE_DIR" ]]; then
      tar -C "$STORAGE_DIR" -czf "${TARGET}/storage-blobs.tar.gz" .
    fi

    (cd "$TARGET" && sha256sum database.sql $( [[ -f storage-blobs.tar.gz ]] && echo storage-blobs.tar.gz ) > manifest.sha256)
    echo "[backup] Verified snapshot created at ${TARGET}"
    ;;
  restore)
    SNAP="${2:-}"
    if [[ -z "$SNAP" || ! -f "${SNAP}/manifest.sha256" ]]; then
      echo "Usage: $0 restore <snapshot_dir> (must contain manifest.sha256)" >&2
      exit 1
    fi
    (cd "$SNAP" && sha256sum -c manifest.sha256)
    PGPASSWORD="${POSTGRES_PASSWORD:-}" psql \
      -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d "$PG_DB" \
      -v ON_ERROR_STOP=1 -f "${SNAP}/database.sql"
    if [[ -f "${SNAP}/storage-blobs.tar.gz" ]]; then
      mkdir -p "$STORAGE_DIR"
      tar -C "$STORAGE_DIR" -xzf "${SNAP}/storage-blobs.tar.gz"
    fi
    echo "[restore] Coordinated restore completed from ${SNAP}"
    ;;
  *)
    echo "Unknown action '$ACTION'. Use 'backup' or 'restore'." >&2
    exit 1
    ;;
esac
