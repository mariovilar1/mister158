/**
 * Validación de las puntuaciones de una jornada.
 * Un dato desconocido es ausencia de puntuación, nunca un cero.
 * @module dominio/puntuaciones
 */

/** @typedef {{ participanteId: string, puntos: number }} Puntuacion */

export class DatosIncompletosError extends Error {
  constructor(mensaje, faltan = []) {
    super(mensaje);
    this.name = 'DatosIncompletosError';
    this.faltan = faltan;
  }
}

/**
 * Comprueba que hay exactamente una puntuación entera por participante de la plantilla.
 * @param {Puntuacion[]} puntuaciones
 * @param {string[]} plantilla ids de los participantes de la temporada
 * @returns {Puntuacion[]} copia validada
 */
export function validarPuntuacionesCompletas(puntuaciones, plantilla) {
  if (!Array.isArray(puntuaciones)) throw new TypeError('puntuaciones debe ser una lista');
  if (!Array.isArray(plantilla) || plantilla.length === 0) throw new TypeError('La plantilla no puede estar vacía');
  const enPlantilla = new Set(plantilla);
  if (enPlantilla.size !== plantilla.length) throw new RangeError('La plantilla tiene participantes repetidos');
  const vistos = new Set();
  for (const p of puntuaciones) {
    if (!p || typeof p.participanteId !== 'string') throw new TypeError('Cada puntuación necesita participanteId');
    if (!enPlantilla.has(p.participanteId)) {
      throw new RangeError(`"${p.participanteId}" no pertenece a la plantilla de la temporada`);
    }
    if (vistos.has(p.participanteId)) throw new RangeError(`Puntuación duplicada para "${p.participanteId}"`);
    if (p.puntos === null || p.puntos === undefined) {
      throw new DatosIncompletosError(`Falta la puntuación de "${p.participanteId}"`, [p.participanteId]);
    }
    if (!Number.isSafeInteger(p.puntos)) {
      throw new TypeError(`Los puntos de "${p.participanteId}" deben ser un entero (puede ser negativo)`);
    }
    vistos.add(p.participanteId);
  }
  const faltan = plantilla.filter((id) => !vistos.has(id));
  if (faltan.length > 0) {
    throw new DatosIncompletosError(`Faltan puntuaciones de: ${faltan.join(', ')}`, faltan);
  }
  return puntuaciones.map((p) => ({ participanteId: p.participanteId, puntos: p.puntos }));
}

/**
 * Agrupa por puntos. Devuelve grupos ordenados de mejor a peor, con la posición
 * (1 = primero) que ocupa cada grupo: ranking de competición "1-2-2-4".
 * Dentro de un grupo, los ids se ordenan alfabéticamente para que el resultado sea determinista.
 * @param {Puntuacion[]} puntuaciones ya validadas
 * @returns {{ puntos: number, posicionDesde: number, posicionHasta: number, ids: string[] }[]}
 */
export function agruparPorPuntos(puntuaciones) {
  const porPuntos = new Map();
  for (const p of puntuaciones) {
    if (!porPuntos.has(p.puntos)) porPuntos.set(p.puntos, []);
    porPuntos.get(p.puntos).push(p.participanteId);
  }
  const ordenados = [...porPuntos.entries()].sort((a, b) => b[0] - a[0]);
  const grupos = [];
  let posicion = 1;
  for (const [puntos, ids] of ordenados) {
    ids.sort();
    grupos.push({ puntos, posicionDesde: posicion, posicionHasta: posicion + ids.length - 1, ids });
    posicion += ids.length;
  }
  return grupos;
}
