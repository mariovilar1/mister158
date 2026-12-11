import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previsionBote, publicarJornada, jornadaPendiente, cerrarTemporada } from '../../app/js/dominio/index.js';
import { jornadasHistoricas, puntos12, PLANTILLA_12 } from './ayudas.js';

test('sin puntos: bruto máximo teórico calculado y exención INDETERMINADA (no se asume cero)', () => {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const p = previsionBote({ temporada, plantilla, jornadas });
  assert.equal(p.jornadasJugadas, 15);
  assert.equal(p.jornadasRestantes, 23);
  assert.equal(p.penalizadoRealCent, 20995);
  assert.equal(p.boteBrutoMaxTeoricoCent, 20995 + 23 * 1400); // 531,95 €
  assert.equal(p.liderId, null);
  assert.equal(p.motivoIndeterminada, 'sin_puntos');
  assert.equal(p.previsionPenalizacionesCampeonCent, null);
  assert.equal(p.previsionNetaCenaCent, null);
  assert.equal(p.recaudadoCent, 0);
});

test('con líder único: previsión del campeón por su media y previsión neta para la cena', () => {
  const t = { id: 't', nombre: 'P', jornadasTotal: 4, estado: 'activa', campeonId: null };
  // tato lidera y paga 5 € en la J2 (media 2,50 €/jornada).
  const jornadas = [
    publicarJornada(jornadaPendiente('t', 1), puntos12({ tato: 1000 }), PLANTILLA_12),
    publicarJornada(jornadaPendiente('t', 2), puntos12({ tato: -50 }), PLANTILLA_12),
  ];
  const p = previsionBote({ temporada: t, plantilla: PLANTILLA_12, jornadas });
  assert.equal(p.liderId, 'tato');
  assert.equal(p.penalizadoRealCent, 2800);
  assert.equal(p.boteBrutoMaxTeoricoCent, 2800 + 2 * 1400);
  assert.equal(p.previsionPenalizacionesCampeonCent, 500 + 500);
  assert.equal(p.previsionNetaCenaCent, 5600 - 1000);
});

test('con empate en cabeza la previsión del campeón es indeterminada', () => {
  const t = { id: 't', nombre: 'P', jornadasTotal: 3, estado: 'activa', campeonId: null };
  const jornadas = [publicarJornada(jornadaPendiente('t', 1), puntos12({ tato: 120 }), PLANTILLA_12)];
  const p = previsionBote({ temporada: t, plantilla: PLANTILLA_12, jornadas });
  assert.equal(p.liderId, null);
  assert.equal(p.motivoIndeterminada, 'empate_en_cabeza');
  assert.equal(p.previsionPenalizacionesCampeonCent, null);
  assert.equal(p.previsionNetaCenaCent, null);
  assert.ok(p.boteBrutoMaxTeoricoCent > 0);
});

test('temporada cerrada: recaudado real separado de las previsiones', () => {
  const t = { id: 't', nombre: 'P', jornadasTotal: 2, estado: 'activa', campeonId: null };
  const jornadas = [
    publicarJornada(jornadaPendiente('t', 1), puntos12({ tato: 1000 }), PLANTILLA_12),
    publicarJornada(jornadaPendiente('t', 2), puntos12({ tato: -50 }), PLANTILLA_12),
  ];
  const cerrada = cerrarTemporada(t, jornadas, PLANTILLA_12);
  const p = previsionBote({
    temporada: cerrada, plantilla: PLANTILLA_12, jornadas,
    pagos: [{ temporadaId: 't', participanteId: 'jaco', importeCent: 900 }],
  });
  assert.equal(p.jornadasRestantes, 0);
  assert.equal(p.boteBrutoMaxTeoricoCent, 2800);
  assert.equal(p.previsionPenalizacionesCampeonCent, 500);
  assert.equal(p.previsionNetaCenaCent, 2300);
  assert.equal(p.recaudadoCent, 900);
});
