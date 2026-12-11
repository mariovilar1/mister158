/**
 * Cálculo de las penalizaciones de una jornada.
 * @module dominio/penalizaciones
 */
import { repartirHaciaAbajo } from './dinero.js';
import { REGLA_2026_27, validarRegla } from './regla.js';
import { agruparPorPuntos, validarPuntuacionesCompletas } from './puntuaciones.js';

/**
 * @typedef {{
 *   participanteId: string,
 *   importeCent: number,
 *   posicionDesde: number,
 *   posicionHasta: number,
 * }} Penalizacion
 * posicionDesde/Hasta = posiciones ocupadas en la jornada (1 = primero). Con empate, Desde < Hasta.
 */

/**
 * Posición de cada participante a efectos de penalizaciones (1 = primero).
 * D11: quien tiene saldo negativo y no puntúa ocupa las últimas posiciones, sea cual sea su puntuación; si son
 * varios, empatan entre sí en la cola. El resto se ordena por puntos efectivos (empate = mismas centésimas).
 * @param {import('./puntuaciones.js').PuntuacionNormalizada[]} validas puntuaciones ya validadas
 * @returns {{ centesimas: number | null, saldoNegativo: boolean, posicionDesde: number, posicionHasta: number, ids: string[] }[]}
 */
export function gruposDePosicion(validas) {
  const conSaldo = validas.filter((p) => p.saldoNegativo === true);
  const resto = validas.filter((p) => p.saldoNegativo !== true);
  const grupos = agruparPorPuntos(resto).map((g) => ({ ...g, saldoNegativo: false }));
  if (conSaldo.length > 0) {
    grupos.push({
      centesimas: null,
      saldoNegativo: true,
      posicionDesde: resto.length + 1,
      posicionHasta: validas.length,
      ids: conSaldo.map((p) => p.participanteId).sort(),
    });
  }
  return grupos;
}

/**
 * Posición de cada participante en la jornada a efectos de penalizaciones (para vistas previas e informes).
 * @param {import('./puntuaciones.js').Puntuacion[]} puntuaciones
 * @param {string[]} plantilla
 * @returns {{ participanteId: string, puntos: number, saldoNegativo: boolean, posicionDesde: number, posicionHasta: number }[]}
 */
export function posicionesDeJornada(puntuaciones, plantilla) {
  const validas = validarPuntuacionesCompletas(puntuaciones, plantilla);
  const puntosDe = new Map(validas.map((p) => [p.participanteId, p.puntos]));
  return gruposDePosicion(validas).flatMap((g) => g.ids.map((id) => ({
    participanteId: id,
    puntos: puntosDe.get(id),
    saldoNegativo: g.saldoNegativo,
    posicionDesde: g.posicionDesde,
    posicionHasta: g.posicionHasta,
  })));
}

/**
 * Calcula las penalizaciones de una jornada completa.
 *
 * Regla: se ordena por puntos; el último paga tramosCent[0], el penúltimo tramosCent[1], etc.
 * Si varios empatan, se suman los tramos de las posiciones que ocupan (incluidas las que no
 * penalizan, que valen 0) y se reparte a partes iguales, redondeando cada parte hacia abajo
 * al múltiplo de regla.redondeo.multiploCent. El sobrante se pierde.
 * D11: los participantes con saldo negativo ocupan las últimas posiciones y empatan entre sí (ver gruposDePosicion).
 *
 * @param {import('./puntuaciones.js').Puntuacion[]} puntuaciones
 * @param {string[]} plantilla
 * @param {import('./regla.js').Regla} [regla]
 * @returns {{ penalizaciones: Penalizacion[], totalCent: number, sobranteCent: number, reglaId: string }}
 */
export function calcularPenalizaciones(puntuaciones, plantilla, regla = REGLA_2026_27) {
  validarRegla(regla);
  const validas = validarPuntuacionesCompletas(puntuaciones, plantilla);
  const n = validas.length;
  if (n < regla.tramosCent.length) {
    throw new RangeError(`Se necesitan al menos ${regla.tramosCent.length} participantes`);
  }
  /** Importe del tramo de una posición (1 = primero) contando desde la cola. */
  const tramoDePosicion = (pos) => regla.tramosCent[n - pos] ?? 0;

  const penalizaciones = [];
  let sobranteCent = 0;
  for (const g of gruposDePosicion(validas)) {
    let suma = 0;
    for (let pos = g.posicionDesde; pos <= g.posicionHasta; pos++) suma += tramoDePosicion(pos);
    if (suma === 0) continue;
    const { parteCent, sobranteCent: s } = repartirHaciaAbajo(suma, g.ids.length, regla.redondeo.multiploCent);
    sobranteCent += s;
    if (parteCent === 0) continue;
    for (const id of g.ids) {
      penalizaciones.push({
        participanteId: id,
        importeCent: parteCent,
        posicionDesde: g.posicionDesde,
        posicionHasta: g.posicionHasta,
      });
    }
  }
  // Orden de presentación: de mayor a menor importe; a igualdad, por id.
  penalizaciones.sort((a, b) => b.importeCent - a.importeCent || a.participanteId.localeCompare(b.participanteId));
  const totalCent = penalizaciones.reduce((acc, p) => acc + p.importeCent, 0);
  return { penalizaciones, totalCent, sobranteCent, reglaId: regla.id };
}
