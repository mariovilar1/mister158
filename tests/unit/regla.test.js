import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGLA_2026_27, validarRegla, totalPorJornadaCent, calcularPenalizaciones } from '../../app/js/dominio/index.js';
import { PLANTILLA_12, puntos12 } from './ayudas.js';

test('la regla 2026/27 reparte 14 € por jornada y es inmutable', () => {
  assert.equal(totalPorJornadaCent(), 1400);
  assert.deepEqual([...REGLA_2026_27.tramosCent], [500, 400, 300, 200]);
  assert.ok(Object.isFrozen(REGLA_2026_27) && Object.isFrozen(REGLA_2026_27.tramosCent));
});

test('validarRegla rechaza reglas mal formadas', () => {
  assert.throws(() => validarRegla(null), TypeError);
  assert.throws(() => validarRegla({ tramosCent: [] }), TypeError);
  assert.throws(() => validarRegla({ tramosCent: [1.5], redondeo: { modo: 'abajo', multiploCent: 5 } }), RangeError);
  assert.throws(() => validarRegla({ tramosCent: [500], redondeo: { modo: 'cercano', multiploCent: 5 } }), RangeError);
  assert.throws(() => validarRegla({ tramosCent: [500], redondeo: { modo: 'abajo', multiploCent: 0 } }), RangeError);
});

test('la regla es parametrizable por temporada (p. ej. redondeo al céntimo)', () => {
  const alCentimo = { id: 'prueba', tramosCent: [500, 400, 300, 200], redondeo: { modo: 'abajo', multiploCent: 1 } };
  const r = calcularPenalizaciones(puntos12({ mateo: 30, alex: 30 }), PLANTILLA_12, alCentimo);
  assert.equal(r.penalizaciones.find((p) => p.participanteId === 'alex').importeCent, 166);
  assert.throws(() => calcularPenalizaciones(puntos12().slice(0, 3), PLANTILLA_12.slice(0, 3)), RangeError);
});
