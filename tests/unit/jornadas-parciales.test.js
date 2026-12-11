// D13: jornadas parciales. Puntos SINTÉTICOS salvo J1–J15 (fixture de puntos verificado).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  guardarJornadaParcial, publicarJornada, jornadaPendiente, anadirPuntosAJornadaHistorica, analizarPuntosPegados,
  clasificacionGeneral, clasificacionJornada, resumenEconomico, evolucionPenalizaciones, evolucionBote,
  rachasSinPenalizacion, validarCierre, MOTIVO_BLOQUEO, planificarImportacion, tienePuntosParciales, ESTADO,
  REGLA_2026_27,
} from '../../app/js/dominio/index.js';
import { argumentosJornadaParcial, jornadasDesdeFilas } from '../../app/js/datos/mapeo.js';
import { jornadasHistoricas, puntos12, mapa, cargarFixtureHistorico } from './ayudas.js';

const fx = cargarFixtureHistorico();

/** Temporada real: J1–J15 con sus puntos verificados y J16–J38 pendientes. */
function temporadaConPuntos() {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const tsv = readFileSync(new URL('../fixtures/puntos-2026-27-j1-j15.tsv', import.meta.url), 'utf8');
  const { jornadas: imp } = analizarPuntosPegados(tsv, fx.participantes, 38);
  const conPuntos = jornadas.map((j) => anadirPuntosAJornadaHistorica(j, imp.find((x) => x.numero === j.numero).puntuaciones, plantilla).jornada);
  const todas = Array.from({ length: 38 }, (_, i) => conPuntos[i] ?? jornadaPendiente(temporada.id, i + 1));
  return { temporada, plantilla, jornadas: todas };
}
const sustituir = (jornadas, nueva) => jornadas.map((j) => (j.numero === nueva.numero ? nueva : j));
const totalDe = (general, id) => general.filas.find((f) => f.participanteId === id).puntos;

test('guardar una parcial: estado parcial, puntos de toda la plantilla y sin penalizaciones', () => {
  const { temporada, plantilla } = temporadaConPuntos();
  const j = guardarJornadaParcial(jornadaPendiente(temporada.id, 23), puntos12(), plantilla);
  assert.equal(j.estado, ESTADO.PARCIAL);
  assert.equal(j.origen, null);
  assert.equal(j.reglaId, null);
  assert.deepEqual(j.penalizaciones, []);
  assert.equal(j.puntuaciones.length, 12);
  assert.equal(tienePuntosParciales(j), true);
});

test('una parcial exige los 12 puntos y no admite históricas ni finalizadas', () => {
  const { temporada, plantilla, jornadas } = temporadaConPuntos();
  assert.throws(() => guardarJornadaParcial(jornadaPendiente(temporada.id, 23), puntos12().slice(1), plantilla));
  assert.throws(() => guardarJornadaParcial(jornadas[0], puntos12(), plantilla), /histórica/);
  const fin = publicarJornada(jornadaPendiente(temporada.id, 16), puntos12(), plantilla);
  assert.throws(() => guardarJornadaParcial(fin, puntos12(), plantilla), /finalizada/);
});

test('varias parciales a la vez cuentan en la general, marcada como provisional', () => {
  const { temporada, plantilla, jornadas } = temporadaConPuntos();
  const base = clasificacionGeneral(jornadas, plantilla);
  assert.equal(base.provisional, false);
  assert.equal(totalDe(base, 'becerra'), 828);
  const j23 = guardarJornadaParcial(jornadaPendiente(temporada.id, 23), puntos12({ becerra: 5 }), plantilla);
  const j30 = guardarJornadaParcial(jornadaPendiente(temporada.id, 30), puntos12({ becerra: 7 }), plantilla);
  const con = sustituir(sustituir(jornadas, j23), j30);
  const g = clasificacionGeneral(con, plantilla);
  assert.equal(g.provisional, true);
  assert.deepEqual(g.jornadasParciales, [23, 30]);
  assert.equal(g.completa, false);
  assert.equal(totalDe(g, 'becerra'), 828 + 5 + 7);
  assert.equal(totalDe(g, 'mario'), 758 + 120 + 120);
  assert.deepEqual(g.jornadasConPuntos, [...Array(15)].map((_, i) => i + 1).concat([23, 30]));
});

test('las parciales no cambian economía, bote, evolución ni rachas', () => {
  const { temporada, plantilla, jornadas } = temporadaConPuntos();
  const con = sustituir(sustituir(jornadas,
    guardarJornadaParcial(jornadaPendiente(temporada.id, 23), puntos12(), plantilla)),
    guardarJornadaParcial(jornadaPendiente(temporada.id, 24), puntos12({ jaco: 500 }), plantilla));
  assert.deepEqual(resumenEconomico({ temporada, plantilla, jornadas: con }), resumenEconomico({ temporada, plantilla, jornadas }));
  assert.equal(resumenEconomico({ temporada, plantilla, jornadas: con }).totales.penalizadoCent, 20995);
  assert.deepEqual(evolucionPenalizaciones(con, plantilla), evolucionPenalizaciones(jornadas, plantilla));
  assert.deepEqual(evolucionBote(con), evolucionBote(jornadas));
  assert.deepEqual(rachasSinPenalizacion(con, plantilla), rachasSinPenalizacion(jornadas, plantilla));
});

test('clasificación de una parcial: provisional, sin penalizaciones y con el saldo negativo último', () => {
  const { temporada, plantilla } = temporadaConPuntos();
  const j = guardarJornadaParcial(jornadaPendiente(temporada.id, 23),
    puntos12().map((p) => (p.participanteId === 'mario' ? { ...p, saldoNegativo: true } : p)), plantilla);
  const c = clasificacionJornada(j, plantilla);
  assert.equal(c.conPuntos, true);
  assert.equal(c.provisional, true);
  assert.ok(c.filas.every((f) => f.penalizacionCent === 0));
  assert.equal(c.filas.at(-1).participanteId, 'mario');
});

test('corregir una parcial sustituye sus puntos y finalizarla los reemplaza por los definitivos, sin duplicar', () => {
  const { temporada, plantilla, jornadas } = temporadaConPuntos();
  let j23 = guardarJornadaParcial(jornadaPendiente(temporada.id, 23), puntos12({ alex: 20 }), plantilla);
  j23 = guardarJornadaParcial(j23, puntos12({ alex: 22 }), plantilla); // corrección de Mister
  let con = sustituir(jornadas, j23);
  assert.equal(totalDe(clasificacionGeneral(con, plantilla), 'alex'), 819 + 22);
  const plan = planificarImportacion([{ numero: 23, puntuaciones: puntos12({ alex: 45 }) }], con, plantilla, REGLA_2026_27);
  assert.equal(plan[0].accion, 'publicar');
  assert.equal(plan[0].sobrescribe, true);
  const fin = publicarJornada(j23, puntos12({ alex: 45 }), plantilla);
  assert.equal(fin.estado, ESTADO.PUBLICADA);
  assert.equal(fin.puntuaciones.length, 12);
  assert.deepEqual(mapa(fin.penalizaciones), { jaco: 500, becerra: 400, david: 300, mateo: 200 });
  con = sustituir(con, fin);
  const g = clasificacionGeneral(con, plantilla);
  assert.equal(g.provisional, false);
  assert.equal(totalDe(g, 'alex'), 819 + 45);
  assert.equal(resumenEconomico({ temporada, plantilla, jornadas: con }).totales.penalizadoCent, 20995 + 1400);
});

test('no se puede cerrar la temporada con jornadas parciales', () => {
  const { temporada, plantilla, jornadas } = temporadaConPuntos();
  // Todas las jornadas restantes finalizadas salvo J23 y J30, que quedan parciales.
  const todas = jornadas.map((j) => {
    if (j.numero <= 15) return j;
    if (j.numero === 23 || j.numero === 30) return guardarJornadaParcial(j, puntos12(), plantilla);
    return publicarJornada(j, puntos12(), plantilla);
  });
  const v = validarCierre(temporada, todas, plantilla);
  assert.equal(v.puedeCerrar, false);
  assert.ok(v.motivos.includes(MOTIVO_BLOQUEO.JORNADAS_PARCIALES));
  assert.deepEqual(v.jornadasParciales, [23, 30]);
});

test('lectura de Supabase y parámetros de la RPC de parciales', () => {
  const filas = jornadasDesdeFilas(
    [{ temporada_id: '2026-27', numero: 23, estado: 'parcial', origen: null, regla_id: null }],
    [{ temporada_id: '2026-27', jornada: 23, participante_id: 'mario', puntos: '12.50' }],
    []);
  assert.equal(filas[0].estado, 'parcial');
  const { plantilla } = temporadaConPuntos();
  const j = guardarJornadaParcial(jornadaPendiente('2026-27', 23), puntos12({ mario: '12,5' }), plantilla);
  const a = argumentosJornadaParcial(j);
  assert.equal(a.p_numero, 23);
  assert.equal(a.p_puntuaciones.find((p) => p.participante_id === 'mario').puntos, '12.50');
  assert.ok(!('p_penalizaciones' in a));
  assert.throws(() => argumentosJornadaParcial(jornadaPendiente('2026-27', 24)));
});
