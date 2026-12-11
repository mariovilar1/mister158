/**
 * Dinero en céntimos enteros. Nunca se usan decimales binarios para importes.
 * @module dominio/dinero
 */

/** Lanza si el valor no es un entero seguro. */
export function assertCentimos(valor, nombre = 'importe') {
  if (!Number.isSafeInteger(valor)) {
    throw new TypeError(`${nombre} debe ser un entero de céntimos; recibido: ${String(valor)}`);
  }
  return valor;
}

/**
 * Convierte un texto en euros ("3,50", "3.50", "5", "1,65 €") a céntimos enteros
 * sin pasar por coma flotante. Admite como máximo dos decimales.
 */
export function eurosACentimos(texto) {
  if (typeof texto === 'number') texto = String(texto);
  if (typeof texto !== 'string') throw new TypeError('Se esperaba un texto con un importe en euros');
  const limpio = texto.replace(/€/g, '').trim();
  const m = /^(-)?(\d+)(?:[.,](\d{1,2}))?$/.exec(limpio);
  if (!m) throw new RangeError(`Importe no válido: "${texto}"`);
  const [, signo, enteros, decimales = ''] = m;
  const cent = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
  const resultado = signo ? -cent : cent;
  return assertCentimos(resultado);
}

/**
 * Formatea céntimos como euros en español de España: 1650 -> "16,50 €".
 * Separador de miles solo a partir de 5 cifras enteras (norma RAE/es-ES).
 */
export function formatearEuros(cent, { simbolo = true } = {}) {
  assertCentimos(cent);
  const negativo = cent < 0;
  const abs = Math.abs(cent);
  let enteros = String(Math.trunc(abs / 100));
  const decimales = String(abs % 100).padStart(2, '0');
  if (enteros.length >= 5) enteros = enteros.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negativo ? '-' : ''}${enteros},${decimales}${simbolo ? ' €' : ''}`;
}

/**
 * Reparte un total entre n personas a partes iguales y redondea cada parte
 * HACIA ABAJO al múltiplo indicado (D1: múltiplos de 5 céntimos).
 * El sobrante no se asigna a nadie.
 * @returns {{ parteCent: number, sobranteCent: number }}
 */
export function repartirHaciaAbajo(totalCent, n, multiploCent = 5) {
  assertCentimos(totalCent, 'totalCent');
  if (totalCent < 0) throw new RangeError('El total a repartir no puede ser negativo');
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('n debe ser un entero >= 1');
  if (!Number.isSafeInteger(multiploCent) || multiploCent < 1) {
    throw new RangeError('multiploCent debe ser un entero >= 1');
  }
  const parteCent = Math.floor(totalCent / (n * multiploCent)) * multiploCent;
  return { parteCent, sobranteCent: totalCent - parteCent * n };
}

/** Suma una lista de céntimos validando cada elemento. */
export function sumarCentimos(lista) {
  return lista.reduce((acc, v) => acc + assertCentimos(v), 0);
}
