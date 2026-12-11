import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resumenEconomico, clasificacionGeneral, anadirPuntosAJornadaHistorica, publicarJornada, ORIGEN,
} from '../../app/js/dominio/index.js';
import { jornadasHistoricas, puntos12, mapa } from './ayudas.js';

// Valores esperados copiados del mensaje de Mario (fuente independiente del fixture).
const ESPERADO_CENT = {
  adri: 2815, pablo: 2665, david: 2200, rober: 1900, alex: 1850, jaco: 1750,
  tato: 1715, pepe: 1500, mario: 1400, mateo: 1250, pedro: 1050, becerra: 900,
};

test('el histórico J1–J15 reproduce los 12 acumulados y el total de 209,95 €', () => {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  assert.equal(jornadas.length, 15);
  const eco = resumenEconomico({ temporada, plantilla, jornadas });
  assert.deepEqual(Object.fromEntries(eco.filas.map((f) => [f.participanteId, f.penalizadoCent])), ESPERADO_CENT);
  assert.equal(eco.totales.penalizadoCent, 20995);
  assert.equal(eco.totales.exentoCent, 0);
  assert.equal(eco.totales.pagadoCent, 0);
  assert.equal(eco.filas[0].participanteId, 'adri');
});

test('cada jornada histórica suma 14 € salvo la J12 (13,95 €), que se conserva tal cual', () => {
  const { jornadas } = jornadasHistoricas();
  for (const j of jornadas) {
    const suma = j.penalizaciones.reduce((a, p) => a + p.importeCent, 0);
    assert.equal(suma, j.numero === 12 ? 1395 : 1400, `J${j.numero}`);
    assert.equal(j.origen, ORIGEN.HISTORICO);
    assert.equal(j.puntuaciones, null);
  }
});

test('sin puntuaciones no hay clasificación deportiva: valores nulos, nunca ceros', () => {
  const { plantilla, jornadas } = jornadasHistoricas();
  const g = clasificacionGeneral(jornadas, plantilla);
  assert.equal(g.sinDatos, true);
  assert.deepEqual(g.jornadasSinPuntos, [...Array(15)].map((_, i) => i + 1));
  assert.deepEqual(g.lideres, []);
  for (const f of g.filas) {
    assert.equal(f.puntos, null);
    assert.equal(f.posicion, null);
    assert.equal(f.diferenciaLider, null);
  }
});

test('añadir puntos a una jornada histórica conserva sus penalizaciones y avisa de discrepancias (D3)', () => {
  const { plantilla, jornadas } = jornadasHistoricas();
  const j1 = jornadas[0];
  // Puntos SINTÉTICOS que no cuadran con el histórico de la J1.
  const r = anadirPuntosAJornadaHistorica(j1, puntos12(), plantilla);
  assert.deepEqual(r.jornada.penalizaciones, j1.penalizaciones);
  assert.equal(r.jornada.origen, ORIGEN.HISTORICO);
  assert.equal(r.jornada.puntuaciones.length, 12);
  assert.ok(r.discrepancias.length > 0);
  // La jornada original no se ha modificado.
  assert.equal(j1.puntuaciones, null);
});

test('puntos coherentes con el histórico no generan discrepancias (J12, triple empate)', () => {
  const { plantilla, jornadas } = jornadasHistoricas();
  const j12 = jornadas[11];
  // Puntos SINTÉTICOS compatibles con la J12: david último, rober penúltimo y pablo/tato/adri empatados.
  const p = puntos12({ david: 1, rober: 2, pablo: 3, tato: 3, adri: 3 });
  const r = anadirPuntosAJornadaHistorica(j12, p, plantilla);
  assert.deepEqual(r.discrepancias, []);
});

test('una jornada histórica no se puede recalcular con publicarJornada', () => {
  const { plantilla, jornadas } = jornadasHistoricas();
  assert.throws(() => publicarJornada(jornadas[0], puntos12(), plantilla), /histórica/);
});

test('añadir puntos a las jornadas históricas no cambia la economía', () => {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const conPuntos = jornadas.map((j) => anadirPuntosAJornadaHistorica(j, puntos12(), plantilla).jornada);
  const antes = resumenEconomico({ temporada, plantilla, jornadas });
  const despues = resumenEconomico({ temporada, plantilla, jornadas: conPuntos });
  assert.deepEqual(despues, antes);
  assert.deepEqual(mapa(conPuntos[11].penalizaciones), mapa(jornadas[11].penalizaciones));
});
