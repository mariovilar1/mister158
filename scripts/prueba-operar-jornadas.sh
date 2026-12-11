#!/usr/bin/env bash
# Prueba de integración de scripts/operar-jornadas.js (A20) contra una base de datos LOCAL con las migraciones
# aplicadas (scripts/db-local o `supabase db start`). Nunca contra mister158.
# Uso: scripts/prueba-operar-jornadas.sh "<url de conexión local>"
set -euo pipefail
URL="${1:?Indica la URL de conexión de la base de datos local}"
case "$URL" in *supabase.co*|*pooler.supabase.com*) echo "Solo contra una base de datos local" >&2; exit 2;; esac
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
ADMIN=00000000-0000-4000-8000-0000000000ad
PSQL=(psql "$URL" -v ON_ERROR_STOP=1 -q -X -t -A)
TSV="$RAIZ/tests/fixtures/puntos-2026-27-j1-j15.tsv"

"${PSQL[@]}" -c "insert into auth.users (id) values ('$ADMIN') on conflict do nothing;
                 insert into private.administradores (user_id) values ('$ADMIN') on conflict do nothing;" >/dev/null
contar() { "${PSQL[@]}" -c "select (select count(*) from public.puntuaciones)||'/'||(select sum(importe_cent) from public.penalizaciones)||'/'||(select count(*) from private.auditoria where tabla = 'operacion')"; }
esperar_error() { # $1 fichero SQL, $2 texto esperado en el error
  if "${PSQL[@]}" -f "$1" >"$TMP/salida" 2>&1; then echo "FALLO: se esperaba «$2»"; exit 1; fi
  grep -q "$2" "$TMP/salida" || { echo "FALLO: se esperaba «$2»:"; cat "$TMP/salida"; exit 1; }
}

[ "$(contar)" = "0/20995/0" ] || { echo "FALLO: estado inicial inesperado $(contar)"; exit 1; }

node "$RAIZ/scripts/operar-jornadas.js" "$TSV" --admin "$ADMIN" --modo simular >"$TMP/sim.sql" 2>/dev/null
esperar_error "$TMP/sim.sql" 'SIMULACION_REVERTIDA'
grep -q '"puntuaciones_total": 180' "$TMP/salida" || { echo "FALLO: informe de simulación"; cat "$TMP/salida"; exit 1; }
[ "$(contar)" = "0/20995/0" ] || { echo "FALLO: la simulación dejó cambios $(contar)"; exit 1; }
echo "ok simulación J1–J15 revertida"

node "$RAIZ/scripts/operar-jornadas.js" "$TSV" --admin "$ADMIN" --modo aplicar --aprobacion "Prueba local de integración" >"$TMP/apl.sql" 2>/dev/null
"${PSQL[@]}" -f "$TMP/apl.sql" >/dev/null 2>&1
[ "$(contar)" = "180/20995/1" ] || { echo "FALLO: tras aplicar $(contar)"; exit 1; }
echo "ok aplicación J1–J15 (180 puntos, 209,95 € intactos, 1 marca de auditoría)"

esperar_error "$TMP/apl.sql" 'ABORTADO: alguna de las jornadas'
[ "$(contar)" = "180/20995/1" ] || { echo "FALLO: el reintento cambió datos"; exit 1; }
echo "ok reintento rechazado (sin duplicados)"

printf 'Jornada\tAdri\tAlex\tBecerra\tDavid\tJaco\tMario\tMateo\tPablo\tPedro\tPepe\tRober\tTato\nJ16\t-4 SN\t50\t51\t52\t53\t54\t55\t56\t57\t58\t59\t60\n' >"$TMP/j16.tsv"
node "$RAIZ/scripts/operar-jornadas.js" "$TMP/j16.tsv" --admin "$ADMIN" --modo aplicar --aprobacion "Prueba local de integración J16" >"$TMP/j16.sql" 2>/dev/null
"${PSQL[@]}" -f "$TMP/j16.sql" >/dev/null 2>&1
[ "$(contar)" = "192/22395/2" ] || { echo "FALLO: tras publicar J16 $(contar)"; exit 1; }
[ "$("${PSQL[@]}" -c "select importe_cent from public.penalizaciones where jornada = 16 and participante_id = 'adri'")" = "500" ] \
  || { echo "FALLO: el saldo negativo de J16 no queda último"; exit 1; }
echo "ok J16 publicada por publicar_jornada (SN último, 14 €)"

# D13: dos jornadas parciales a la vez (J23 y J24), corrección y finalización de J23.
printf 'Jornada\tAdri\tAlex\tBecerra\tDavid\tJaco\tMario\tMateo\tPablo\tPedro\tPepe\tRober\tTato\nJ23\t15\t22\t5\t10\t12\t21\t14\t14\t19\t23\t0\t10\nJ24\t1\t2\t3\t4\t5\t6\t7\t8\t9\t10\t11\t12\n' >"$TMP/par.tsv"
node "$RAIZ/scripts/operar-jornadas.js" "$TMP/par.tsv" --admin "$ADMIN" --parcial --modo aplicar --aprobacion "Prueba local parciales J23 y J24" >"$TMP/par.sql" 2>/dev/null
"${PSQL[@]}" -f "$TMP/par.sql" >/dev/null 2>&1
[ "$(contar)" = "216/22395/3" ] || { echo "FALLO: tras las parciales $(contar)"; exit 1; }
[ "$("${PSQL[@]}" -c "select string_agg(numero::text, ',' order by numero) from public.jornadas where estado = 'parcial'")" = "23,24" ] \
  || { echo "FALLO: J23 y J24 no quedan parciales"; exit 1; }
echo "ok J23 y J24 parciales a la vez (24 puntos, sin penalizaciones, bote intacto)"

esperar_error "$TMP/par.sql" 'ya tiene puntos'
sed 's/^J23\t15/J23\t16/' "$TMP/par.tsv" | grep -v '^J24' >"$TMP/cor.tsv"
node "$RAIZ/scripts/operar-jornadas.js" "$TMP/cor.tsv" --admin "$ADMIN" --parcial --corregir --modo aplicar --aprobacion "Prueba local corrección J23" >"$TMP/cor.sql" 2>/dev/null
"${PSQL[@]}" -f "$TMP/cor.sql" >/dev/null 2>&1
[ "$(contar)" = "216/22395/4" ] || { echo "FALLO: tras corregir la parcial $(contar)"; exit 1; }
[ "$("${PSQL[@]}" -c "select puntos from public.puntuaciones where jornada = 23 and participante_id = 'adri'")" = "16.00" ] \
  || { echo "FALLO: la corrección no se aplicó"; exit 1; }
echo "ok parcial corregida sin duplicar (y sin --corregir se rechaza)"

sed 's/^J23\t16/J23\t40/' "$TMP/cor.tsv" >"$TMP/fin.tsv"
node "$RAIZ/scripts/operar-jornadas.js" "$TMP/fin.tsv" --admin "$ADMIN" --modo aplicar --aprobacion "Prueba local finalizar J23" >"$TMP/fin.sql" 2>/dev/null
"${PSQL[@]}" -f "$TMP/fin.sql" >/dev/null 2>&1
[ "$(contar)" = "216/23795/5" ] || { echo "FALLO: tras finalizar J23 $(contar)"; exit 1; }
[ "$("${PSQL[@]}" -c "select estado from public.jornadas where numero = 23")/$("${PSQL[@]}" -c "select estado from public.jornadas where numero = 24")" = "publicada/parcial" ] \
  || { echo "FALLO: estados tras finalizar J23"; exit 1; }
echo "ok J23 finalizada (definitivos sustituyen a provisionales, 14 €) y J24 sigue parcial"

# Sin el administrador registrado, es_admin() es false: no se escribe nada.
"${PSQL[@]}" -c "delete from private.administradores where user_id = '$ADMIN'" >/dev/null
sed 's/J16/J17/' "$TMP/j16.tsv" >"$TMP/j17.tsv"
node "$RAIZ/scripts/operar-jornadas.js" "$TMP/j17.tsv" --admin "$ADMIN" --modo aplicar --aprobacion "Prueba local sin administrador" >"$TMP/j17.sql" 2>/dev/null
esperar_error "$TMP/j17.sql" 'es_admin() es false'
[ "$(contar)" = "216/23795/5" ] || { echo "FALLO: escribió sin administrador"; exit 1; }
echo "ok sin administrador no escribe"
