/**
 * Validación de las puntuaciones de una jornada.
 * Un dato desconocido es ausencia de puntuación, nunca un cero.
 * @module dominio/puntuaciones
 */
import { centesimasAPuntos, puntosACentesimas } from './puntos.js';

/**
 * @typedef {{ participanteId: string, puntos: number | string, saldoNegativo?: boolean }} Puntuacion
 * puntos: puntuación EFECTIVA contabilizada por Mister, decimal exacto con hasta 2 decimales (D7).
 * saldoNegativo: true si Mister indica que el participante no puntúa por saldo negativo (D11). Es un estado,
 * no un valor de puntos: un 0 legítimo y un «no puntúa» se distinguen por este campo, nunca por los puntos.
 * @typedef {{ participanteId: string, puntos: number, centesimas: number, saldoNegativo?: true }} PuntuacionNormalizada
 */

export class DatosIncompletosError extends Error {
  constructor(mensaje, faltan = []) {
    super(mensaje);
    this.name = 'DatosIncompletosError';
    this.faltan = faltan;
  }
}

/**
 * Comprueba que hay exactamente una puntuación exacta por participante de la plantilla.
 * @param {Puntuacion[]} puntuaciones
 * @param {string[]} plantilla ids de los participantes de la temporada
 * @returns {PuntuacionNormalizada[]} copia validada y normalizada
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
    if (p.saldoNegativo !== undefined && typeof p.saldoNegativo !== 'boolean') {
      throw new TypeError(`saldoNegativo de "${p.participanteId}" debe ser true o false`);
    }
    try {
      puntosACentesimas(p.puntos);
    } catch (e) {
      throw new TypeError(`Puntos de "${p.participanteId}": ${e.message}`);
    }
    vistos.add(p.participanteId);
  }
  const faltan = plantilla.filter((id) => !vistos.has(id));
  if (faltan.length > 0) {
    throw new DatosIncompletosError(`Faltan puntuaciones de: ${faltan.join(', ')}`, faltan);
  }
  return puntuaciones.map((p) => {
    const centesimas = puntosACentesimas(p.puntos);
    const n = { participanteId: p.participanteId, puntos: centesimasAPuntos(centesimas), centesimas };
    if (p.saldoNegativo === true) n.saldoNegativo = true;
    return n;
  });
}

/**
 * Agrupa por puntos exactos (empate = mismas centésimas). Devuelve grupos ordenados de mejor a peor,
 * con la posición (1 = primero) que ocupa cada grupo: ranking de competición "1-2-2-4".
 * Dentro de un grupo, los ids se ordenan alfabéticamente para que el resultado sea determinista.
 * @param {{ participanteId: string, centesimas: number }[]} puntuaciones ya normalizadas
 * @returns {{ centesimas: number, posicionDesde: number, posicionHasta: number, ids: string[] }[]}
 */
export function agruparPorPuntos(puntuaciones) {
  const porPuntos = new Map();
  for (const p of puntuaciones) {
    if (!Number.isSafeInteger(p.centesimas)) throw new TypeError('agruparPorPuntos requiere centésimas enteras');
    if (!porPuntos.has(p.centesimas)) porPuntos.set(p.centesimas, []);
    porPuntos.get(p.centesimas).push(p.participanteId);
  }
  const ordenados = [...porPuntos.entries()].sort((a, b) => b[0] - a[0]);
  const grupos = [];
  let posicion = 1;
  for (const [centesimas, ids] of ordenados) {
    ids.sort();
    grupos.push({ centesimas, posicionDesde: posicion, posicionHasta: posicion + ids.length - 1, ids });
    posicion += ids.length;
  }
  return grupos;
}

/** true si alguna puntuación está marcada con saldo negativo (D11). */
export function haySaldoNegativo(puntuaciones) {
  return Array.isArray(puntuaciones) && puntuaciones.some((p) => p?.saldoNegativo === true);
}
