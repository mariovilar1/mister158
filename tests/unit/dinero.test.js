import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eurosACentimos, formatearEuros, repartirHaciaAbajo, assertCentimos, sumarCentimos } from '../../app/js/dominio/index.js';

test('eurosACentimos convierte textos en euros sin coma flotante', () => {
  assert.equal(eurosACentimos('5'), 500);
  assert.equal(eurosACentimos('3,50'), 350);
  assert.equal(eurosACentimos('3.5'), 350);
  assert.equal(eurosACentimos('1,65 €'), 165);
  assert.equal(eurosACentimos('0,05'), 5);
  assert.equal(eurosACentimos('209,95'), 20995);
  assert.equal(eurosACentimos('-2,10'), -210);
});

test('eurosACentimos rechaza formatos ambiguos o con más de 2 decimales', () => {
  for (const malo of ['', 'abc', '1,234', '1.000,50', '1,', ',5', '3 50']) {
    assert.throws(() => eurosACentimos(malo), RangeError, malo);
  }
  assert.throws(() => eurosACentimos(null), TypeError);
});

test('formatearEuros usa el formato de España', () => {
  assert.equal(formatearEuros(0), '0,00 €');
  assert.equal(formatearEuros(165), '1,65 €');
  assert.equal(formatearEuros(20995), '209,95 €');
  assert.equal(formatearEuros(123456), '1234,56 €');
  assert.equal(formatearEuros(1234567), '12.345,67 €');
  assert.equal(formatearEuros(-50), '-0,50 €');
  assert.equal(formatearEuros(350, { simbolo: false }), '3,50');
});

test('assertCentimos rechaza decimales y valores no numéricos', () => {
  assert.throws(() => assertCentimos(1.5), TypeError);
  assert.throws(() => assertCentimos('100'), TypeError);
  assert.throws(() => assertCentimos(Number.NaN), TypeError);
  assert.equal(sumarCentimos([165, 165, 165]), 495);
});

test('repartirHaciaAbajo redondea hacia abajo a múltiplos de 0,05 € (D1)', () => {
  assert.deepEqual(repartirHaciaAbajo(500, 3), { parteCent: 165, sobranteCent: 5 }); // caso J12
  assert.deepEqual(repartirHaciaAbajo(700, 2), { parteCent: 350, sobranteCent: 0 });
  assert.deepEqual(repartirHaciaAbajo(200, 3), { parteCent: 65, sobranteCent: 5 }); // 0,666… -> 0,65
  assert.deepEqual(repartirHaciaAbajo(1400, 12), { parteCent: 115, sobranteCent: 20 }); // 1,1666… -> 1,15
  assert.deepEqual(repartirHaciaAbajo(900, 4), { parteCent: 225, sobranteCent: 0 });
  assert.deepEqual(repartirHaciaAbajo(0, 5), { parteCent: 0, sobranteCent: 0 });
  assert.deepEqual(repartirHaciaAbajo(7, 1), { parteCent: 5, sobranteCent: 2 });
});

test('repartirHaciaAbajo valida sus argumentos', () => {
  assert.throws(() => repartirHaciaAbajo(-1, 2), RangeError);
  assert.throws(() => repartirHaciaAbajo(100, 0), RangeError);
  assert.throws(() => repartirHaciaAbajo(100, 2, 0), RangeError);
  assert.throws(() => repartirHaciaAbajo(1.5, 2), TypeError);
});
