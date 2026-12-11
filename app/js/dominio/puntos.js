/**
 * Puntos Fantasy como decimales exactos (D7): hasta 2 decimales, con signo.
 * Internamente se trabaja en centésimas enteras para sumar y comparar sin errores de coma flotante.
 * Equivale a NUMERIC(10,2) en PostgreSQL.
 * @module dominio/puntos
 */

/** Límite de NUMERIC(10,2): 8 cifras enteras. */
export const MAX_CENTESIMAS = 99_999_999_99;

/**
 * Convierte un valor de puntos a centésimas enteras.
 * Admite enteros, números con hasta 2 decimales (12.5) y textos ("12,5", "-3.25").
 * Rechaza valores con más de 2 decimales (p. ej. 0.1 + 0.2), NaN, Infinity y notación exponencial.
 * @param {number|string} valor
 * @returns {number}
 */
export function puntosACentesimas(valor) {
  let texto;
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) throw new TypeError(`Puntos no válidos: ${valor}`);
    texto = String(valor);
  } else if (typeof valor === 'string') {
    texto = valor.trim();
  } else {
    throw new TypeError(`Los puntos deben ser un número; recibido: ${String(valor)}`);
  }
  const m = /^(-)?(\d+)(?:[.,](\d{1,2}))?$/.exec(texto);
  if (!m) throw new TypeError(`Puntos no válidos o con más de 2 decimales: "${texto}"`);
  const [, signo, enteros, dec = ''] = m;
  const abs = Number(enteros) * 100 + Number(dec.padEnd(2, '0'));
  if (!Number.isSafeInteger(abs) || abs > MAX_CENTESIMAS) throw new RangeError(`Puntos fuera de rango: "${texto}"`);
  return signo && abs !== 0 ? -abs : abs;
}

/** Centésimas -> número JS con como mucho 2 decimales (representación exacta al imprimirse). */
export function centesimasAPuntos(centesimas) {
  if (!Number.isSafeInteger(centesimas)) throw new TypeError('Las centésimas deben ser un entero');
  return centesimas / 100;
}

/**
 * Formatea puntos en es-ES sin decimales innecesarios: 1200 -> "12", 1250 -> "12,5", -325 -> "-3,25".
 * @param {number} centesimas
 */
export function formatearPuntos(centesimas) {
  if (!Number.isSafeInteger(centesimas)) throw new TypeError('Las centésimas deben ser un entero');
  const negativo = centesimas < 0;
  const abs = Math.abs(centesimas);
  const enteros = Math.trunc(abs / 100);
  const dec = String(abs % 100).padStart(2, '0').replace(/0+$/, '');
  return `${negativo ? '-' : ''}${enteros}${dec ? `,${dec}` : ''}`;
}
