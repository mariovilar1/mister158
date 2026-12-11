import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  jornadaPendiente, publicarJornada, clasificacionGeneral, clasificacionJornada,
} from '../../app/js/dominio/index.js';
import { PLANTILLA_12, puntos12, jornadasHistoricas } from './ayudas.js';

const pub = (n, p) => publicarJornada(jornadaPendiente('t', n), p, PLANTILLA_12);
const fila = (g, id) => g.filas.find((f) => f.participanteId === id);

test('clasificación de jornada con empates comparte posición (1-2-2-4)', () => {
  const c = clasificacionJornada(pub(1, puntos12({ rober: 110 })), PLANTILLA_12);
  assert.equal(c.conPuntos, true);
  assert.deepEqual(c.filas.slice(0, 4).map((f) => [f.participanteId, f.posicion]), [['mario', 1], ['rober', 2], ['tato', 2], ['pablo', 4]]);
  assert.equal(c.filas.at(-1).penalizacionCent, 500);
});

test('clasificación de jornada histórica sin puntos: posiciones nulas y penalizaciones visibles', () => {
  const { plantilla, jornadas } = jornadasHistoricas();
  const c = clasificacionJornada(jornadas[0], plantilla);
  assert.equal(c.conPuntos, false);
  assert.ok(c.filas.every((f) => f.puntos === null && f.posicion === null));
  assert.equal(c.filas.find((f) => f.participanteId === 'adri').penalizacionCent, 500);
});

test('clasificación general: acumulado, diferencia con el líder y cambio de posición', () => {
  const j1 = pub(1, puntos12());
  const j2 = pub(2, puntos12({ mario: 0, jaco: 300 }));
  const g = clasificacionGeneral([j2, j1], PLANTILLA_12); // orden de entrada indiferente
  assert.equal(g.sinDatos, false);
  assert.equal(g.completa, true);
  assert.deepEqual(g.jornadasConPuntos, [1, 2]);
  assert.deepEqual(g.lideres, ['jaco']); // 10 + 300
  assert.equal(fila(g, 'jaco').posicion, 1);
  assert.equal(fila(g, 'jaco').posicionAnterior, 12);
  assert.equal(fila(g, 'jaco').cambio, 11);
  assert.equal(fila(g, 'tato').puntos, 220);
  assert.equal(fila(g, 'tato').diferenciaLider, 90);
  assert.equal(fila(g, 'mario').posicionAnterior, 1);
  assert.ok(fila(g, 'mario').cambio < 0);
});

test('con una sola jornada no hay posición anterior', () => {
  const g = clasificacionGeneral([pub(1, puntos12())], PLANTILLA_12);
  assert.ok(g.filas.every((f) => f.posicionAnterior === null && f.cambio === null));
});

test('empate en cabeza: varios líderes y diferencia 0', () => {
  const g = clasificacionGeneral([pub(1, puntos12({ tato: 120 }))], PLANTILLA_12);
  assert.equal(g.empateEnCabeza, true);
  assert.deepEqual(g.lideres, ['mario', 'tato']);
  assert.equal(fila(g, 'tato').diferenciaLider, 0);
  assert.equal(fila(g, 'tato').posicion, 1);
  assert.equal(fila(g, 'rober').posicion, 3);
});

test('clasificación parcial: marca las jornadas publicadas sin puntos y no las cuenta como cero', () => {
  const { plantilla, jornadas } = jornadasHistoricas();
  const j16 = publicarJornada(jornadaPendiente('2026-27', 16), puntos12(), plantilla);
  const g = clasificacionGeneral([...jornadas, j16], plantilla);
  assert.equal(g.completa, false);
  assert.equal(g.jornadasSinPuntos.length, 15);
  assert.deepEqual(g.jornadasConPuntos, [16]);
  assert.equal(fila(g, 'mario').puntos, 120);
});

test('las jornadas pendientes no cuentan', () => {
  const g = clasificacionGeneral([pub(1, puntos12()), jornadaPendiente('t', 2)], PLANTILLA_12);
  assert.deepEqual(g.jornadasConPuntos, [1]);
  assert.equal(g.completa, true);
});
