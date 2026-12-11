import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  jornadaPendiente, publicarJornada, validarCierre, cerrarTemporada, CierreBloqueadoError, MOTIVO_BLOQUEO,
  anadirPuntosAJornadaHistorica,
} from '../../app/js/dominio/index.js';
import { PLANTILLA_12, puntos12, jornadasHistoricas } from './ayudas.js';

const TEMPORADA = Object.freeze({ id: 't', nombre: 'Prueba', jornadasTotal: 4, estado: 'activa', campeonId: null });
const pub = (n, p) => publicarJornada(jornadaPendiente('t', n), p, PLANTILLA_12);
const completa = (extra = {}) => [1, 2, 3, 4].map((n) => pub(n, puntos12(n === 4 ? extra : {})));

test('cierre con todas las jornadas y líder único: campeón asignado', () => {
  const v = validarCierre(TEMPORADA, completa(), PLANTILLA_12);
  assert.equal(v.puedeCerrar, true);
  assert.equal(v.campeonId, 'mario');
  const cerrada = cerrarTemporada(TEMPORADA, completa(), PLANTILLA_12);
  assert.equal(cerrada.estado, 'cerrada');
  assert.equal(cerrada.campeonId, 'mario');
  assert.equal(TEMPORADA.estado, 'activa', 'no muta la temporada original');
});

test('cierre bloqueado con jornadas pendientes', () => {
  const v = validarCierre(TEMPORADA, completa().slice(0, 3), PLANTILLA_12);
  assert.equal(v.puedeCerrar, false);
  assert.deepEqual(v.motivos, [MOTIVO_BLOQUEO.JORNADAS_PENDIENTES]);
  assert.deepEqual(v.jornadasPendientes, [4]);
  assert.equal(v.campeonId, null);
  assert.throws(() => cerrarTemporada(TEMPORADA, completa().slice(0, 3), PLANTILLA_12), CierreBloqueadoError);
});

test('empate en cabeza sin resolver: no se selecciona campeón (D2 pendiente)', () => {
  // tato suma 30 puntos más en la J4 y empata con mario (4 × 10 de diferencia por jornada => 40 - 40).
  const jornadas = completa({ tato: 150 });
  const v = validarCierre(TEMPORADA, jornadas, PLANTILLA_12);
  assert.equal(v.puedeCerrar, false);
  assert.deepEqual(v.motivos, [MOTIVO_BLOQUEO.EMPATE_EN_CABEZA]);
  assert.deepEqual(v.empatadosEnCabeza, ['mario', 'tato']);
  assert.equal(v.campeonId, null);
  assert.throws(() => cerrarTemporada(TEMPORADA, jornadas, PLANTILLA_12), (e) => e.motivos.includes('empate_en_cabeza'));
});

test('cierre bloqueado si hay jornadas publicadas sin puntos (histórico)', () => {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const v = validarCierre({ ...temporada, jornadasTotal: 15 }, jornadas, plantilla);
  assert.deepEqual(v.motivos, [MOTIVO_BLOQUEO.JORNADAS_SIN_PUNTOS]);
  // Con los puntos añadidos sí se podría cerrar.
  const conPuntos = jornadas.map((j) => anadirPuntosAJornadaHistorica(j, puntos12(), plantilla).jornada);
  assert.equal(validarCierre({ ...temporada, jornadasTotal: 15 }, conPuntos, plantilla).puedeCerrar, true);
});

test('una temporada cerrada no se vuelve a cerrar', () => {
  const v = validarCierre({ ...TEMPORADA, estado: 'cerrada', campeonId: 'mario' }, completa(), PLANTILLA_12);
  assert.ok(v.motivos.includes(MOTIVO_BLOQUEO.YA_CERRADA));
});

test('las jornadas de otra temporada no cuentan para el cierre', () => {
  const ajenas = [1, 2, 3, 4].map((n) => publicarJornada(jornadaPendiente('otra', n), puntos12(), PLANTILLA_12));
  const v = validarCierre(TEMPORADA, ajenas, PLANTILLA_12);
  assert.ok(v.motivos.includes(MOTIVO_BLOQUEO.JORNADAS_PENDIENTES));
});
