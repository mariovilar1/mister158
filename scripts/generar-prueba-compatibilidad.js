// Genera supabase/tests/database/03_compatibilidad.test.sql a partir del fixture real J1–J15 y del motor JS.
// La prueba pgTAP comprueba que la base de datos y el motor dan EXACTAMENTE los mismos importes.
// Uso: node scripts/generar-prueba-compatibilidad.js [--comprobar]
import { readFileSync, writeFileSync } from 'node:fs';
import {
  eurosACentimos, importarJornadaHistorica, publicarJornada, jornadaPendiente, calcularPenalizaciones,
  resumenEconomico, REGLA_2026_27,
} from '../app/js/dominio/index.js';
import { argumentosImportarHistorica, argumentosPublicarJornada } from '../app/js/datos/mapeo.js';

const RUTA = new URL('../supabase/tests/database/03_compatibilidad.test.sql', import.meta.url);
const fx = JSON.parse(readFileSync(new URL('../tests/fixtures/historico-2026-27.json', import.meta.url), 'utf8'));
const plantilla = fx.participantes.map((p) => p.id);
const PREAMBULO_VACIAR = [
  '-- Estas pruebas parten de un esquema vacío: se retiran los datos reales cargados por migración',
  '-- solo dentro de esta transacción (el ROLLBACK final los restaura).',
  'alter table public.temporada_participantes disable trigger plantilla_validar;',
  'delete from public.penalizaciones;',
  'delete from public.puntuaciones;',
  'delete from public.pagos;',
  'delete from public.jornadas;',
  'delete from public.tramos_penalizacion;',
  'delete from public.temporada_participantes;',
  'delete from public.temporadas;',
  'delete from public.participantes;',
  'set constraints all immediate; -- vacía los eventos diferidos de los DELETE',
  'alter table public.temporada_participantes enable trigger plantilla_validar;',
  'set constraints all deferred; -- vuelve al modo por defecto (ambas restricciones son initially deferred)',
  'delete from private.auditoria;',
];
const lit = (v) => `'${String(v).replaceAll("'", "''")}'`;
const json = (v) => `${lit(JSON.stringify(v))}::jsonb`;

const historicas = fx.jornadas.map((j) => importarJornadaHistorica({
  temporadaId: fx.temporada.id,
  numero: j.numero,
  penalizaciones: j.penalizaciones.map((p) => ({ participanteId: p.participanteId, importeCent: eurosACentimos(p.importe) })),
}, plantilla));

// J16 SINTÉTICA (solo para la prueba): triple empate con decimales en la cola para forzar el redondeo.
const puntosJ16 = plantilla.map((id, i) => ({ participanteId: id, puntos: [55, 48.5, 12.25, 5, 12.25, 61, 12.25, 70, 40, 3, 33.5, 66][i] }));
const j16 = publicarJornada(jornadaPendiente(fx.temporada.id, 16), puntosJ16, plantilla);
const detalle16 = calcularPenalizaciones(puntosJ16, plantilla).penalizaciones;
const eco = resumenEconomico({ temporada: fx.temporada, plantilla, jornadas: [...historicas, j16] });

const l = [];
l.push('-- GENERADO por scripts/generar-prueba-compatibilidad.js. No editar a mano.');
l.push('-- Compatibilidad motor JS <-> base de datos con el histórico real J1–J15 y una J16 sintética.');
l.push('begin;');
l.push('create extension if not exists pgtap with schema extensions;');
const pruebas = 4 + plantilla.length;
l.push(`select plan(${pruebas});`);
// Parte de un esquema vacío: retira los datos reales de la migración solo dentro de la transacción.
l.push(...PREAMBULO_VACIAR);
l.push("insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'admin@example.test');");
l.push("insert into private.administradores (user_id) values ('11111111-1111-1111-1111-111111111111');");
l.push(`insert into public.participantes (id, nombre, iniciales) values ${fx.participantes.map((p) => `(${lit(p.id)}, ${lit(p.nombre)}, ${lit(p.nombre.slice(0, 2).toUpperCase())})`).join(', ')};`);
l.push(`insert into public.temporadas (id, nombre, jornadas_total, regla_id) values (${lit(fx.temporada.id)}, ${lit(fx.temporada.nombre)}, ${fx.temporada.jornadasTotal}, ${lit(REGLA_2026_27.id)});`);
l.push(`insert into public.temporada_participantes (temporada_id, participante_id) select ${lit(fx.temporada.id)}, id from public.participantes;`);
l.push(`insert into public.tramos_penalizacion values ${REGLA_2026_27.tramosCent.map((c, i) => `(${lit(fx.temporada.id)}, ${i + 1}, ${c})`).join(', ')};`);
l.push('set local role authenticated;');
l.push(`select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);`);
for (const j of historicas) {
  const a = argumentosImportarHistorica(j);
  l.push(`select public.importar_jornada_historica(${lit(a.p_temporada)}, ${a.p_numero}::smallint, ${json(a.p_penalizaciones)});`);
}
l.push(`select is((select penalizado_cent::int from public.v_bote where temporada_id = ${lit(fx.temporada.id)}), 20995, 'histórico J1–J15 importado: 209,95 €');`);
const a16 = argumentosPublicarJornada(j16, detalle16);
l.push(`select lives_ok($$ select public.publicar_jornada(${lit(a16.p_temporada)}, ${a16.p_numero}::smallint, ${json(a16.p_puntuaciones)}, ${json(a16.p_penalizaciones)}, ${lit(a16.p_regla_id)}) $$, 'J16 calculada por el motor se publica');`);
l.push(`select is((select penalizado_cent::int from public.v_bote where temporada_id = ${lit(fx.temporada.id)}), ${eco.totales.penalizadoCent}, 'total igual al del motor');`);
for (const f of eco.filas) {
  l.push(`select is((select penalizado_cent::int from public.v_economia where temporada_id = ${lit(fx.temporada.id)} and participante_id = ${lit(f.participanteId)}), ${f.penalizadoCent}, ${lit(`${f.participanteId}: igual que el motor`)});`);
}
const empatados = puntosJ16.filter((p) => p.puntos === 12.25).map((p) => p.participanteId).sort();
l.push(`select results_eq($$ select participante_id from public.puntuaciones where temporada_id = ${lit(fx.temporada.id)} and jornada = 16 and puntos = 12.25 order by 1 $$, array[${empatados.map(lit).join(', ')}]::text[], 'los decimales se guardan exactos');`);
l.push('reset role;');
l.push('select * from finish();');
l.push('rollback;');
const sql = `${l.join('\n')}\n`;

if (process.argv.includes('--comprobar')) {
  const actual = readFileSync(RUTA, 'utf8');
  if (actual !== sql) {
    console.error('03_compatibilidad.test.sql está desactualizado: ejecuta node scripts/generar-prueba-compatibilidad.js');
    process.exit(1);
  }
  console.log('03_compatibilidad.test.sql al día');
} else {
  writeFileSync(RUTA, sql);
  console.log(`Generado ${RUTA.pathname} (${pruebas} pruebas)`);
}
