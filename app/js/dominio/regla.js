/**
 * Regla de penalizaciones de MISTER 158 (temporada 2026/27).
 * Fuente: docs/REGLAMENTO.md. Redondeo aprobado por Mario el 11/12/2026 (D1).
 * @module dominio/regla
 */

/** @typedef {{ id: string, tramosCent: number[], redondeo: { modo: 'abajo', multiploCent: number } }} Regla */

/**
 * tramosCent[0] = último, [1] = penúltimo, [2] = antepenúltimo, [3] = cuarto por la cola.
 * El resto de posiciones no penaliza.
 * @type {Readonly<Regla>}
 */
export const REGLA_2026_27 = Object.freeze({
  id: 'v1-cola-5-4-3-2-redondeo-abajo-0,05',
  tramosCent: Object.freeze([500, 400, 300, 200]),
  redondeo: Object.freeze({ modo: 'abajo', multiploCent: 5 }),
});

/** Importe máximo que reparte una jornada con la regla dada (sin pérdidas por redondeo). */
export function totalPorJornadaCent(regla = REGLA_2026_27) {
  return regla.tramosCent.reduce((a, b) => a + b, 0);
}

/** Valida la forma de una regla y la devuelve. */
export function validarRegla(regla) {
  if (!regla || !Array.isArray(regla.tramosCent) || regla.tramosCent.length === 0) {
    throw new TypeError('La regla debe tener tramosCent');
  }
  for (const t of regla.tramosCent) {
    if (!Number.isSafeInteger(t) || t < 0) throw new RangeError('Cada tramo debe ser un entero de céntimos >= 0');
  }
  if (regla.redondeo?.modo !== 'abajo') throw new RangeError('Solo se admite el redondeo "abajo"');
  const m = regla.redondeo.multiploCent;
  if (!Number.isSafeInteger(m) || m < 1) throw new RangeError('multiploCent debe ser un entero >= 1');
  return regla;
}

/**
 * Regla de una temporada a partir de la base de datos (tramos_penalizacion y temporadas).
 * @param {string} id temporadas.regla_id
 * @param {{ posicion_desde_cola: number, importe_cent: number }[]} tramos
 * @param {number} multiploCent temporadas.redondeo_multiplo_cent
 * @returns {Regla}
 */
export function reglaDesdeTramos(id, tramos, multiploCent) {
  const orden = [...tramos].sort((a, b) => a.posicion_desde_cola - b.posicion_desde_cola);
  orden.forEach((t, i) => {
    if (t.posicion_desde_cola !== i + 1) throw new RangeError('Los tramos deben ser consecutivos desde el último (1, 2, 3…)');
  });
  return validarRegla({ id, tramosCent: orden.map((t) => Number(t.importe_cent)), redondeo: { modo: 'abajo', multiploCent: Number(multiploCent) } });
}
