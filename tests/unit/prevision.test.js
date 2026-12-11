import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previsionBote, publicarJornada, jornadaPendiente } from '../../app/js/dominio/index.js';
import { jornadasHistoricas, puntos12, PLANTILLA_12 } from './ayudas.js';

test('sin puntos no hay líder: previsión bruta sin descontar a nadie', () => {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const p = previsionBote({ temporada, plantilla, jornadas });
  assert.equal(p.jornadasJugadas, 15);
  assert.equal(p.jornadasRestantes, 23);
  assert.equal(p.penalizadoActualCent, 20995);
  assert.equal(p.boteBrutoMaxCent, 20995 + 23 * 1400); // 531,95 €
  assert.equal(p.liderId, null);
  assert.equal(p.motivoSinLider, 'sin_puntos');
  assert.equal(p.botePrevistoCent, 53195);
});

test('con líder único se descuenta su exención prevista (acumulado + media × restantes)', () => {
  const t = { id: 't', nombre: 'P', jornadasTotal: 4, estado: 'activa', campeonId: null };
  // tato lidera y paga 5 € en la J2.
  const jornadas = [
    publicarJornada(jornadaPendiente('t', 1), puntos12({ tato: 1000 }), PLANTILLA_12),
    publicarJornada(jornadaPendiente('t', 2), puntos12({ tato: -50 }), PLANTILLA_12),
  ];
  const p = previsionBote({ temporada: t, plantilla: PLANTILLA_12, jornadas });
  assert.equal(p.liderId, 'tato');
  assert.equal(p.boteBrutoMaxCent, 2800 + 2 * 1400);
  assert.equal(p.exencionPrevistaCent, 500 + 500); // media 2,50 € × 2 jornadas
  assert.equal(p.botePrevistoCent, 5600 - 1000);
});

test('con empate en cabeza no se descuenta a nadie', () => {
  const t = { id: 't', nombre: 'P', jornadasTotal: 3, estado: 'activa', campeonId: null };
  const jornadas = [publicarJornada(jornadaPendiente('t', 1), puntos12({ tato: 120 }), PLANTILLA_12)];
  const p = previsionBote({ temporada: t, plantilla: PLANTILLA_12, jornadas });
  assert.equal(p.liderId, null);
  assert.equal(p.motivoSinLider, 'empate_en_cabeza');
  assert.equal(p.botePrevistoCent, p.boteBrutoMaxCent);
});
