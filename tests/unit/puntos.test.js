import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  puntosACentesimas, centesimasAPuntos, formatearPuntos, clasificacionGeneral, publicarJornada, jornadaPendiente,
} from '../../app/js/dominio/index.js';
import { PLANTILLA_12, puntos12 } from './ayudas.js';

test('puntosACentesimas normaliza enteros, decimales y textos', () => {
  assert.equal(puntosACentesimas(12), 1200);
  assert.equal(puntosACentesimas(12.5), 1250);
  assert.equal(puntosACentesimas(-3.25), -325);
  assert.equal(puntosACentesimas('7,1'), 710);
  assert.equal(puntosACentesimas(' 7.10 '), 710);
  assert.equal(puntosACentesimas(0), 0);
  assert.equal(puntosACentesimas(-0), 0);
  assert.equal(puntosACentesimas('-0'), 0);
  assert.equal(puntosACentesimas(99999999.99), 9999999999);
});

test('puntosACentesimas rechaza valores no exactos o fuera de NUMERIC(10,2)', () => {
  for (const malo of [0.1 + 0.2, 1e21, 1e-7, Number.NaN, Infinity, '1,234', '1.2.3', '', 'x', '100000000']) {
    assert.throws(() => puntosACentesimas(malo), Error, String(malo));
  }
  assert.throws(() => puntosACentesimas(null), TypeError);
  assert.throws(() => puntosACentesimas(undefined), TypeError);
});

test('centesimasAPuntos ida y vuelta sin pérdida', () => {
  for (let c = -2000; c <= 2000; c += 7) assert.equal(puntosACentesimas(centesimasAPuntos(c)), c);
  assert.throws(() => centesimasAPuntos(1.5), TypeError);
});

test('formatearPuntos no muestra decimales innecesarios', () => {
  assert.equal(formatearPuntos(1200), '12');
  assert.equal(formatearPuntos(1250), '12,5');
  assert.equal(formatearPuntos(1205), '12,05');
  assert.equal(formatearPuntos(-325), '-3,25');
  assert.equal(formatearPuntos(-50), '-0,5');
  assert.equal(formatearPuntos(0), '0');
  assert.throws(() => formatearPuntos(1.5), TypeError);
});

test('la clasificación general suma decimales sin error de coma flotante', () => {
  // Tres jornadas en las que mario suma 0,1 y tato 0,3 de golpe en la última: ambos acaban con 0,3 más.
  const base = { mario: 200, tato: 200 };
  const j = [
    publicarJornada(jornadaPendiente('t', 1), puntos12({ ...base, mario: 0.1, tato: 0 }), PLANTILLA_12),
    publicarJornada(jornadaPendiente('t', 2), puntos12({ ...base, mario: 0.1, tato: 0 }), PLANTILLA_12),
    publicarJornada(jornadaPendiente('t', 3), puntos12({ ...base, mario: 0.1, tato: 0.3 }), PLANTILLA_12),
  ];
  const g = clasificacionGeneral(j, PLANTILLA_12);
  const f = (id) => g.filas.find((x) => x.participanteId === id);
  assert.equal(f('mario').puntos, 0.3); // con floats sería 0.30000000000000004
  assert.equal(f('tato').puntos, 0.3);
  assert.equal(f('mario').posicion, f('tato').posicion, 'empate exacto');
  assert.equal(f('rober').puntos, 300);
  assert.equal(f('mario').diferenciaLider, 299.7);
});
