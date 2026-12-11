import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evolucionPenalizaciones, evolucionBote, rachasSinPenalizacion, extremos, posicionesEconomicas, resumenEconomico,
  resumenPuntos,
} from '../../app/js/dominio/index.js';
import { jornadasHistoricas, cargarFixtureHistorico } from './ayudas.js';

const fx = cargarFixtureHistorico();
const plantilla = fx.participantes.map((p) => p.id);
const { jornadas } = jornadasHistoricas();
const temporada = { id: fx.temporada.id, jornadasTotal: 38, estado: 'activa', campeonId: null };

test('evolución de penalizaciones: el acumulado final coincide con los acumulados aprobados', () => {
  const ev = evolucionPenalizaciones(jornadas, plantilla);
  assert.equal(ev.get('adri').length, 15);
  assert.equal(ev.get('adri').at(-1).acumuladoCent, 2815);
  assert.equal(ev.get('becerra').at(-1).acumuladoCent, 900);
  assert.deepEqual(ev.get('pablo')[11], { numero: 12, importeCent: 165, acumuladoCent: 350 + 300 + 350 + 500 + 165 });
});

test('evolución del bote: 14 € por jornada salvo J12 y total 209,95 €', () => {
  const ev = evolucionBote(jornadas);
  assert.equal(ev.length, 15);
  assert.equal(ev[11].totalCent, 1395);
  assert.ok(ev.filter((j) => j.numero !== 12).every((j) => j.totalCent === 1400));
  assert.equal(ev.at(-1).acumuladoCent, 20995);
});

test('las jornadas pendientes no cuentan', () => {
  const conPendiente = [...jornadas, { temporadaId: fx.temporada.id, numero: 16, estado: 'pendiente', penalizaciones: [], puntuaciones: null }];
  assert.equal(evolucionBote(conPendiente).length, 15);
  assert.equal(rachasSinPenalizacion(conPendiente, plantilla).get('becerra').actual, 1);
});

test('rachas sin penalización con datos reales', () => {
  const r = rachasSinPenalizacion(jornadas, plantilla);
  // becerra: penalizado en J6 y J14 -> J1–J5 (5), J7–J13 (7), J15 (1).
  assert.deepEqual(r.get('becerra'), { actual: 1, maxima: 7, desde: 7, hasta: 13 });
  // adri: penalizado en J15 -> racha actual 0.
  assert.equal(r.get('adri').actual, 0);
});

test('rachas: un participante nunca penalizado y sin jornadas', () => {
  const j = [{ numero: 1, estado: 'publicada', penalizaciones: [{ participanteId: 'a', importeCent: 500 }] },
    { numero: 2, estado: 'publicada', penalizaciones: [{ participanteId: 'a', importeCent: 500 }] }];
  assert.deepEqual(rachasSinPenalizacion(j, ['a', 'b']).get('b'), { actual: 2, maxima: 2, desde: 1, hasta: 2 });
  assert.deepEqual(rachasSinPenalizacion([], ['a']).get('a'), { actual: 0, maxima: 0, desde: null, hasta: null });
});

test('extremos devuelve todos los empatados', () => {
  const filas = [{ participanteId: 'b', n: 3 }, { participanteId: 'a', n: 3 }, { participanteId: 'c', n: 1 }];
  assert.deepEqual(extremos(filas, (f) => f.n), { max: { valor: 3, ids: ['a', 'b'] }, min: { valor: 1, ids: ['c'] } });
  assert.deepEqual(extremos([], (f) => f.n), { max: null, min: null });
});

test('más y menos penalizado reales', () => {
  const eco = resumenEconomico({ temporada, plantilla, jornadas });
  const e = extremos(eco.filas, (f) => f.penalizadoCent);
  assert.deepEqual(e.max, { valor: 2815, ids: ['adri'] });
  assert.deepEqual(e.min, { valor: 900, ids: ['becerra'] });
});

test('posiciones económicas con empates 1-2-2-4', () => {
  const pos = posicionesEconomicas([
    { participanteId: 'a', penalizadoCent: 900 }, { participanteId: 'b', penalizadoCent: 500 },
    { participanteId: 'c', penalizadoCent: 500 }, { participanteId: 'd', penalizadoCent: 100 },
  ]);
  assert.deepEqual([...pos], [['a', 1], ['b', 2], ['c', 2], ['d', 4]]);
});

test('resumen de puntos: máxima con empates y media de las finalizadas; parciales y pendientes no cuentan; sin puntos es null', () => {
  // Puntos SINTÉTICOS solo para la prueba.
  const pts = (n, estado, mapa) => ({
    temporadaId: 't', numero: n, estado, penalizaciones: [],
    puntuaciones: Object.entries(mapa).map(([participanteId, puntos]) => ({ participanteId, puntos })),
  });
  const js = [
    pts(1, 'publicada', { a: 50, b: '62,5', c: -3 }),
    pts(2, 'publicada', { a: 71, b: 40, c: -1.25 }),
    pts(3, 'publicada', { a: 71, b: '62.5', c: -1.25 }),
    pts(4, 'parcial', { a: 99, b: 99, c: 99 }),
    { temporadaId: 't', numero: 5, estado: 'pendiente', penalizaciones: [], puntuaciones: null },
  ];
  const r = resumenPuntos(js, ['a', 'b', 'c', 'd']);
  assert.deepEqual(r.get('a'), { maxCent: 7100, jornadasMax: [2, 3], mediaCent: 6400, jornadas: 3 });
  assert.deepEqual(r.get('b'), { maxCent: 6250, jornadasMax: [1, 3], mediaCent: 5500, jornadas: 3 });
  // (-300 - 125 - 125) / 3 = -183,33… -> -183 centésimas.
  assert.deepEqual(r.get('c'), { maxCent: -125, jornadasMax: [2, 3], mediaCent: -183, jornadas: 3 });
  assert.equal(r.get('d'), null);
  assert.equal(resumenPuntos(jornadas, plantilla).get('adri'), null); // histórico sin puntos en el fixture
});
