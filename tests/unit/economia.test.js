import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  jornadaPendiente, publicarJornada, cerrarTemporada, resumenEconomico, TemporadasMezcladasError,
} from '../../app/js/dominio/index.js';
import { PLANTILLA_12, puntos12, jornadasHistoricas } from './ayudas.js';

const TEMPORADA = Object.freeze({ id: 't', nombre: 'Prueba', jornadasTotal: 2, estado: 'activa', campeonId: null });
// J1: tato arrasa (1000). J2: tato es último (-50) y paga 5 €, pero gana la general.
// Penalizado: jaco 9 €, becerra 7 €, david 5 €, tato 5 €, mateo 2 €. Total 28 €.
const jornadas = Object.freeze([
  publicarJornada(jornadaPendiente('t', 1), puntos12({ tato: 1000 }), PLANTILLA_12),
  publicarJornada(jornadaPendiente('t', 2), puntos12({ tato: -50 }), PLANTILLA_12),
]);
const fila = (eco, id) => eco.filas.find((f) => f.participanteId === id);
const cerrada = cerrarTemporada(TEMPORADA, jornadas, PLANTILLA_12);
const pago = (participanteId, importeCent, temporadaId = 't') => ({ temporadaId, participanteId, importeCent });

test('durante la temporada el líder provisional no está exento', () => {
  const eco = resumenEconomico({ temporada: TEMPORADA, plantilla: PLANTILLA_12, jornadas });
  assert.equal(eco.cerrada, false);
  assert.equal(eco.campeonId, null);
  assert.equal(fila(eco, 'tato').penalizadoCent, 500);
  assert.equal(fila(eco, 'tato').exentoCent, 0);
  assert.equal(fila(eco, 'tato').exigibleCent, 500);
  assert.equal(eco.totales.penalizadoCent, 2800);
  assert.equal(eco.totales.exigibleCent, 2800);
});

test('al cerrar, el campeón queda exento y su importe no se redistribuye', () => {
  assert.equal(cerrada.campeonId, 'tato');
  const abierta = resumenEconomico({ temporada: TEMPORADA, plantilla: PLANTILLA_12, jornadas });
  const eco = resumenEconomico({ temporada: cerrada, plantilla: PLANTILLA_12, jornadas });
  assert.equal(fila(eco, 'tato').penalizadoCent, 500);
  assert.equal(fila(eco, 'tato').exentoCent, 500);
  assert.equal(fila(eco, 'tato').exigibleCent, 0);
  for (const id of PLANTILLA_12.filter((x) => x !== 'tato')) {
    assert.equal(fila(eco, id).exigibleCent, fila(abierta, id).exigibleCent, `${id} no paga la parte del campeón`);
    assert.equal(fila(eco, id).exentoCent, 0);
  }
  assert.deepEqual(
    { p: eco.totales.penalizadoCent, e: eco.totales.exentoCent, x: eco.totales.exigibleCent },
    { p: 2800, e: 500, x: 2300 },
  );
});

test('pagos: pendiente, exceso y presupuesto efectivo de la cena', () => {
  const eco = resumenEconomico({
    temporada: cerrada, plantilla: PLANTILLA_12, jornadas,
    pagos: [pago('jaco', 900), pago('becerra', 500), pago('david', 600)],
  });
  assert.deepEqual(
    (({ pagadoCent, pendienteCent, excesoCent }) => ({ pagadoCent, pendienteCent, excesoCent }))(fila(eco, 'becerra')),
    { pagadoCent: 500, pendienteCent: 200, excesoCent: 0 },
  );
  assert.equal(fila(eco, 'david').excesoCent, 100);
  assert.equal(fila(eco, 'david').pendienteCent, 0);
  assert.equal(fila(eco, 'jaco').pendienteCent, 0);
  assert.equal(eco.totales.pagadoCent, 2000);
  assert.equal(eco.totales.presupuestoCenaCent, 2000);
  assert.equal(eco.totales.pendienteCent, 400); // becerra 2 € + mateo 2 €
  assert.equal(eco.totales.excesoCent, 100);
});

test('los pagos solo se admiten con la temporada cerrada y deben ser positivos', () => {
  assert.throws(() => resumenEconomico({ temporada: TEMPORADA, plantilla: PLANTILLA_12, jornadas, pagos: [pago('jaco', 100)] }), /cerrada/);
  assert.throws(() => resumenEconomico({ temporada: cerrada, plantilla: PLANTILLA_12, jornadas, pagos: [pago('jaco', 0)] }), RangeError);
  assert.throws(() => resumenEconomico({ temporada: cerrada, plantilla: PLANTILLA_12, jornadas, pagos: [pago('intruso', 100)] }), RangeError);
});

test('separación entre temporadas: no se mezclan jornadas ni pagos', () => {
  const { temporada, plantilla, jornadas: historicas } = jornadasHistoricas();
  const nueva = { id: '2027-28', nombre: '2027/28', jornadasTotal: 38, estado: 'activa', campeonId: null };
  const j1Nueva = publicarJornada(jornadaPendiente(nueva.id, 1), puntos12(), plantilla);

  assert.throws(() => resumenEconomico({ temporada, plantilla, jornadas: [...historicas, j1Nueva] }), TemporadasMezcladasError);
  assert.throws(
    () => resumenEconomico({ temporada: cerrada, plantilla: PLANTILLA_12, jornadas, pagos: [pago('jaco', 100, 'otra')] }),
    TemporadasMezcladasError,
  );
  // Crear la temporada siguiente no altera la anterior.
  const antes = resumenEconomico({ temporada, plantilla, jornadas: historicas });
  const ecoNueva = resumenEconomico({ temporada: nueva, plantilla, jornadas: [j1Nueva] });
  const despues = resumenEconomico({ temporada, plantilla, jornadas: historicas });
  assert.deepEqual(despues, antes);
  assert.equal(ecoNueva.totales.penalizadoCent, 1400);
});
