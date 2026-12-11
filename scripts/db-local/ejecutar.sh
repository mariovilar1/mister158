#!/usr/bin/env bash
# Levanta un PostgreSQL 16 efímero, aplica el stub de Supabase, las migraciones y las pruebas pgTAP.
# Uso (requiere postgresql-16 y postgresql-16-pgtap): scripts/db-local/ejecutar.sh
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN=/usr/lib/postgresql/16/bin
DATA="$(mktemp -d)"
chown postgres "$DATA" 2>/dev/null || true
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
run "$PGBIN/initdb -D $DATA -A trust -U postgres >/dev/null"
run "$PGBIN/pg_ctl -D $DATA -o '-p 54399 -k /tmp' -l $DATA/log -w start >/dev/null"
trap 'run "$PGBIN/pg_ctl -D $DATA -m immediate stop >/dev/null"; rm -rf "$DATA"' EXIT
PSQL="psql -h /tmp -p 54399 -U postgres -v ON_ERROR_STOP=1 -q -X"
$PSQL -d postgres -f "$RAIZ/scripts/db-local/stub-supabase.sql" >/dev/null
for m in "$RAIZ"/supabase/migrations/*.sql; do $PSQL -d postgres -f "$m"; done
echo "Migraciones aplicadas"
fallos=0
for t in "$RAIZ"/supabase/tests/database/*.test.sql; do
  echo "== $(basename "$t")"
  salida=$($PSQL -d postgres -t -A -f "$t" 2>&1) || fallos=1
  echo "$salida" | grep -E "^not ok|^# |ERROR|Looks like" || true
  echo "   ok: $(echo "$salida" | grep -c "^ok")"
  echo "$salida" | grep -q "^not ok" && fallos=1
done
echo "== procedimiento semanal (A20)"
"$RAIZ/scripts/prueba-operar-jornadas.sh" "host=/tmp port=54399 user=postgres dbname=postgres" || fallos=1
exit $fallos
