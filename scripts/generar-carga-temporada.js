// Genera, a partir del fixture real (tests/fixtures/historico-2026-27.json):
//   1. La migración de datos de la temporada 2026/27 (participantes, plantilla, tramos, 38 jornadas y J1–J15).
//   2. La prueba pgTAP supabase/tests/database/04_datos_reales.test.sql que verifica esa carga.
// El fixture es la fuente de verdad (D3): los importes se copian tal cual, sin recalcular.
// Uso: node scripts/generar-carga-temporada.js [--comprobar]
import { readFileSync, writeFileSync } from 'node:fs';
import { eurosACentimos, importarJornadaHistorica, REGLA_2026_27 } from '../app/js/dominio/index.js';

const MIGRACION = new URL('../supabase/migrations/20261211130451_datos_temporada_2026_27.sql', import.meta.url);
const PRUEBA = new URL('../supabase/tests/database/04_datos_reales.test.sql', import.meta.url);
// Total publicado por Mario el 11/12/2026. Si el fixture no suma esto, no se genera nada.
const TOTAL_ESPERADO_CENT = 20995;

const fx = JSON.parse(readFileSync(new URL('../tests/fixtures/historico-2026-27.json', import.meta.url), 'utf8'));
const T = fx.temporada.id;
const plantilla = fx.participantes.map((p) => p.id);
const lit = (v) => `'${String(v).replaceAll("'", "''")}'`;

// Validación con el motor: participantes de la plantilla, sin repetir, importes válidos (lanza si algo falla).
const historicas = fx.jornadas.map((j) => importarJornadaHistorica({
  temporadaId: T,
  numero: j.numero,
  penalizaciones: j.penalizaciones.map((p) => ({ participanteId: p.participanteId, importeCent: eurosACentimos(p.importe) })),
}, plantilla));
const filas = historicas.flatMap((j) => j.penalizaciones.map((p) => ({ jornada: j.numero, ...p })));
const totalCent = filas.reduce((s, f) => s + f.importeCent, 0);
if (totalCent !== TOTAL_ESPERADO_CENT) throw new Error(`El fixture suma ${totalCent} céntimos, no ${TOTAL_ESPERADO_CENT}`);
const numeros = historicas.map((j) => j.numero);
if (numeros.join() !== Array.from({ length: 15 }, (_, i) => i + 1).join()) throw new Error('Se esperaban J1–J15 consecutivas');
const acumulado = new Map(plantilla.map((id) => [id, 0]));
for (const f of filas) acumulado.set(f.participanteId, acumulado.get(f.participanteId) + f.importeCent);
const totalJornada = (n) => filas.filter((f) => f.jornada === n).reduce((s, f) => s + f.importeCent, 0);

// Iniciales: 3 primeras letras del nombre en mayúsculas (dato de presentación, no de negocio). Deben ser únicas.
const iniciales = (nombre) => nombre.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();
if (new Set(fx.participantes.map((p) => iniciales(p.nombre))).size !== plantilla.length) throw new Error('Iniciales repetidas');

const ultimaHistorica = numeros.at(-1);
const total = fx.temporada.jornadasTotal;

// ---------------------------------------------------------------- Migración
const m = [];
m.push('-- GENERADO por scripts/generar-carga-temporada.js a partir de tests/fixtures/historico-2026-27.json. No editar a mano.');
m.push(`-- Carga real de la temporada ${fx.temporada.nombre}: ${plantilla.length} participantes, ${total} jornadas, J1–J${ultimaHistorica} históricas (D3).`);
m.push('-- Las puntuaciones de J1–J15 se desconocen: NO se crean filas en public.puntuaciones (ni ceros ni inventadas).');
m.push('-- No se registra ningún pago: las penalizaciones acumuladas no son pagos.');
m.push('-- Las filas quedan registradas en private.auditoria por los triggers del esquema.');
m.push('');
m.push('-- Salvaguarda contra duplicados: la carga solo se ejecuta sobre una base sin estos datos.');
m.push('do $$');
m.push('begin');
m.push(`  if exists (select 1 from public.temporadas where id = ${lit(T)} or nombre = ${lit(fx.temporada.nombre)})`);
m.push(`     or exists (select 1 from public.participantes where id in (${plantilla.map(lit).join(', ')}))`);
m.push(`     or exists (select 1 from public.participantes where nombre in (${fx.participantes.map((p) => lit(p.nombre)).join(', ')})) then`);
m.push(`    raise exception 'La temporada ${T} o sus participantes ya existen: la carga no se repite' using errcode = 'P0001';`);
m.push('  end if;');
m.push('end;');
m.push('$$;');
m.push('');
m.push('insert into public.participantes (id, nombre, iniciales) values');
m.push(fx.participantes.map((p) => `  (${lit(p.id)}, ${lit(p.nombre)}, ${lit(iniciales(p.nombre))})`).join(',\n') + ';');
m.push('');
m.push('insert into public.temporadas (id, nombre, jornadas_total, estado, regla_id, redondeo_multiplo_cent) values');
m.push(`  (${lit(T)}, ${lit(fx.temporada.nombre)}, ${total}, 'activa', ${lit(REGLA_2026_27.id)}, ${REGLA_2026_27.redondeo.multiploCent});`);
m.push('');
m.push('insert into public.temporada_participantes (temporada_id, participante_id) values');
m.push(plantilla.map((id) => `  (${lit(T)}, ${lit(id)})`).join(',\n') + ';');
m.push('');
m.push('insert into public.tramos_penalizacion (temporada_id, posicion_desde_cola, importe_cent) values');
m.push(REGLA_2026_27.tramosCent.map((c, i) => `  (${lit(T)}, ${i + 1}, ${c})`).join(',\n') + ';');
m.push('');
m.push(`-- J1–J${ultimaHistorica}: publicadas con origen histórico (sin regla: se conservan tal cual se publicaron).`);
m.push('insert into public.jornadas (temporada_id, numero, estado, origen, publicada_en)');
m.push(`  select ${lit(T)}, n, 'publicada', 'historico', now() from generate_series(1, ${ultimaHistorica}) n;`);
m.push(`-- J${ultimaHistorica + 1}–J${total}: pendientes.`);
m.push('insert into public.jornadas (temporada_id, numero)');
m.push(`  select ${lit(T)}, n from generate_series(${ultimaHistorica + 1}, ${total}) n;`);
m.push('');
m.push('-- Penalizaciones históricas, importes originales en céntimos (posiciones desconocidas: NULL).');
m.push('insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent) values');
m.push(filas.map((f) => `  (${lit(T)}, ${f.jornada}, ${lit(f.participanteId)}, ${f.importeCent})`).join(',\n') + ';');
m.push('');
m.push('-- Comprobación final: si algo no cuadra, la migración entera se revierte.');
m.push('do $$');
m.push('declare');
m.push('  v_total bigint;');
m.push('  v_malos text;');
m.push('begin');
m.push(`  select sum(importe_cent) into v_total from public.penalizaciones where temporada_id = ${lit(T)};`);
m.push(`  if v_total is distinct from ${TOTAL_ESPERADO_CENT} then`);
m.push(`    raise exception 'Total histórico % distinto de ${TOTAL_ESPERADO_CENT}', v_total;`);
m.push('  end if;');
m.push('  select string_agg(e.participante_id, \', \') into v_malos');
m.push(`    from (values ${plantilla.map((id) => `(${lit(id)}, ${acumulado.get(id)})`).join(', ')}) esperado(participante_id, cent)`);
m.push(`    join public.v_economia e on e.temporada_id = ${lit(T)} and e.participante_id = esperado.participante_id`);
m.push('   where e.penalizado_cent <> esperado.cent or e.pagado_cent <> 0;');
m.push('  if v_malos is not null then');
m.push('    raise exception \'Acumulados incorrectos: %\', v_malos;');
m.push('  end if;');
m.push(`  if (select count(*) from public.puntuaciones where temporada_id = ${lit(T)}) <> 0`);
m.push(`     or (select count(*) from public.pagos where temporada_id = ${lit(T)}) <> 0`);
m.push(`     or (select count(*) from public.jornadas where temporada_id = ${lit(T)}) <> ${total} then`);
m.push('    raise exception \'Carga incoherente (puntuaciones, pagos o jornadas)\';');
m.push('  end if;');
m.push('end;');
m.push('$$;');
const sqlMigracion = `${m.join('\n')}\n`;

// ---------------------------------------------------------------- Prueba pgTAP
const p = [];
let n = 0;
const t = (linea) => { n += 1; p.push(linea); };
const valores = (arr) => arr.join(', ');
p.push('-- GENERADO por scripts/generar-carga-temporada.js. No editar a mano.');
p.push('-- Verifica la carga real de la temporada aplicada por migración (sin datos de prueba previos).');
p.push('begin;');
p.push('create extension if not exists pgtap with schema extensions;');
p.push('select plan(__PLAN__);');
p.push('');
p.push('-- Estructura de la temporada');
t(`select results_eq($$ select id, nombre, iniciales from public.participantes order by id $$, $$ values ${valores([...fx.participantes].sort((a, b) => a.id.localeCompare(b.id)).map((x) => `(${lit(x.id)}, ${lit(x.nombre)}, ${lit(iniciales(x.nombre))})`))} $$, 'los ${plantilla.length} participantes reales, y ninguno más');`);
t(`select results_eq($$ select nombre, jornadas_total::int, estado, regla_id, redondeo_multiplo_cent::int, campeon_id, cerrada_en from public.temporadas $$, $$ values (${lit(fx.temporada.nombre)}, ${total}, 'activa', ${lit(REGLA_2026_27.id)}, ${REGLA_2026_27.redondeo.multiploCent}, null::text, null::timestamptz) $$, 'una sola temporada ${fx.temporada.nombre}, activa, de ${total} jornadas y sin campeón');`);
t(`select is((select count(*)::int from public.temporada_participantes where temporada_id = ${lit(T)} and activo), ${plantilla.length}, 'plantilla de ${plantilla.length}, todos activos (D8 sin activar)');`);
t(`select results_eq($$ select posicion_desde_cola::int, importe_cent from public.tramos_penalizacion where temporada_id = ${lit(T)} order by 1 $$, $$ values ${valores(REGLA_2026_27.tramosCent.map((c, i) => `(${i + 1}, ${c})`))} $$, 'tramos 5/4/3/2 €');`);
t(`select results_eq($$ select numero::int from public.jornadas where temporada_id = ${lit(T)} and estado = 'publicada' and origen = 'historico' and regla_id is null order by 1 $$, $$ select generate_series(1, ${ultimaHistorica}) $$, 'J1–J${ultimaHistorica} publicadas como históricas');`);
t(`select results_eq($$ select numero::int from public.jornadas where temporada_id = ${lit(T)} and estado = 'pendiente' and origen is null and publicada_en is null order by 1 $$, $$ select generate_series(${ultimaHistorica + 1}, ${total}) $$, 'J${ultimaHistorica + 1}–J${total} pendientes');`);
t(`select is((select count(*)::int from public.jornadas where temporada_id = ${lit(T)}), ${total}, 'exactamente ${total} jornadas');`);
p.push('');
p.push('-- Penalizaciones: importes originales, sin duplicados');
t(`select results_eq($$ select jornada::int, participante_id, importe_cent, posicion_desde, posicion_hasta from public.penalizaciones order by 1, 2 $$, $$ values ${valores([...filas].sort((a, b) => a.jornada - b.jornada || a.participanteId.localeCompare(b.participanteId)).map((f) => `(${f.jornada}, ${lit(f.participanteId)}, ${f.importeCent}, null::smallint, null::smallint)`))} $$, 'las ${filas.length} penalizaciones históricas, idénticas al fixture');`);
t(`select is((select count(*)::int from (select distinct temporada_id, jornada, participante_id from public.penalizaciones) d), ${filas.length}, 'sin filas duplicadas');`);
t(`select is((select penalizado_cent::int from public.v_bote where temporada_id = ${lit(T)}), ${TOTAL_ESPERADO_CENT}, 'total penalizado 209,95 €');`);
t(`select is((select sum(importe_cent)::int from public.penalizaciones where temporada_id = ${lit(T)} and jornada = 12), ${totalJornada(12)}, 'J12 conserva el redondeo histórico (13,95 €)');`);
for (const id of [...plantilla].sort((a, b) => acumulado.get(b) - acumulado.get(a) || a.localeCompare(b))) {
  t(`select is((select penalizado_cent::int from public.v_economia where temporada_id = ${lit(T)} and participante_id = ${lit(id)}), ${acumulado.get(id)}, ${lit(`acumulado de ${id}`)});`);
}
p.push('');
p.push('-- Lo desconocido no se inventa y lo penalizado no es lo pagado');
t(`select is((select count(*)::int from public.puntuaciones), 0, 'ninguna puntuación: los puntos de J1–J${ultimaHistorica} son desconocidos');`);
t(`select is((select count(*)::int from public.pagos), 0, 'ningún pago registrado');`);
t(`select results_eq($$ select recaudado_cent::int, exento_cent::int from public.v_bote where temporada_id = ${lit(T)} $$, $$ values (0, 0) $$, 'recaudado 0 y sin exención mientras la temporada está activa');`);
t(`select ok((select count(*) from private.auditoria where tabla = 'penalizaciones' and accion = 'INSERT') >= ${filas.length}, 'la carga queda auditada');`);
p.push('');
p.push('-- Seguridad intacta: lectura pública, escritura solo para el administrador con MFA');
p.push("insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'admin@example.test');");
p.push("insert into private.administradores (user_id) values ('11111111-1111-1111-1111-111111111111');");
p.push('set local role anon;');
p.push(`select set_config('request.jwt.claims', '{"role":"anon"}', true);`);
t(`select is((select count(*)::int from public.v_economia where temporada_id = ${lit(T)}), ${plantilla.length}, 'anon lee la economía');`);
t(`select throws_ok($$ insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent) values (${lit(T)}, 16, 'mario', 100) $$, '42501', null, 'anon no escribe penalizaciones');`);
p.push('reset role;');
p.push('set local role authenticated;');
p.push(`select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);`);
t(`select throws_ok($$ select public.anadir_puntos_historicos(${lit(T)}, 1::smallint, '[]') $$, '42501', null, 'el administrador sin MFA (aal1) no añade puntos');`);
p.push(`select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);`);
t(`select throws_ok($$ select public.importar_jornada_historica(${lit(T)}, 1::smallint, '[{"participante_id":"mario","importe_cent":500}]') $$, 'P0001', null, 'el histórico no se reimporta ni se sobrescribe');`);
t(`select throws_ok($$ insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent) values (${lit(T)}, 1, ${lit(filas[0].participanteId)}, 100) $$, '23505', null, 'no se puede duplicar una penalización');`);
p.push('');
p.push('-- Los puntos podrán añadirse después sin alterar las penalizaciones (puntos SINTÉTICOS, se revierten)');
const sinteticos = plantilla.map((id, i) => ({ participante_id: id, puntos: String(40 + i) }));
t(`select lives_ok($$ select public.anadir_puntos_historicos(${lit(T)}, 1::smallint, ${lit(JSON.stringify(sinteticos))}::jsonb) $$, 'el administrador con MFA añade puntos a J1');`);
t(`select is((select count(*)::int from public.puntuaciones where temporada_id = ${lit(T)} and jornada = 1), ${plantilla.length}, 'J1 tiene ahora ${plantilla.length} puntuaciones');`);
const j1 = filas.filter((f) => f.jornada === 1).sort((a, b) => a.participanteId.localeCompare(b.participanteId));
t(`select results_eq($$ select participante_id, importe_cent from public.penalizaciones where temporada_id = ${lit(T)} and jornada = 1 order by 1 $$, $$ values ${valores(j1.map((f) => `(${lit(f.participanteId)}, ${f.importeCent})`))} $$, 'las penalizaciones de J1 no cambian');`);
t(`select is((select penalizado_cent::int from public.v_bote where temporada_id = ${lit(T)}), ${TOTAL_ESPERADO_CENT}, 'el total sigue en 209,95 €');`);
p.push('reset role;');
p.push('select * from finish();');
p.push('rollback;');
const sqlPrueba = `${p.join('\n').replace('__PLAN__', String(n))}\n`;

// ---------------------------------------------------------------- Escritura o comprobación
const salidas = [[MIGRACION, sqlMigracion], [PRUEBA, sqlPrueba]];
if (process.argv.includes('--comprobar')) {
  let mal = false;
  for (const [ruta, sql] of salidas) {
    if (readFileSync(ruta, 'utf8') !== sql) { console.error(`${ruta.pathname} está desactualizado`); mal = true; }
  }
  if (mal) { console.error('Ejecuta node scripts/generar-carga-temporada.js'); process.exit(1); }
  console.log('Migración de datos y prueba 04 al día');
} else {
  for (const [ruta, sql] of salidas) writeFileSync(ruta, sql);
  console.log(`Generadas la migración (${filas.length} penalizaciones, ${totalCent} céntimos) y la prueba 04 (${n} pruebas)`);
}
