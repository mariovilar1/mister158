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
 * Calcula las penalizaciones de una jornada completa.
 *
 * Regla: se ordena por puntos; el último paga tramosCent[0], el penúltimo tramosCent[1], etc.
 * Si varios empatan, se suman los tramos de las posiciones que ocupan (incluidas las que no
 * penalizan, que valen 0) y se reparte a partes iguales, redondeando cada parte hacia abajo
 * al múltiplo de regla.redondeo.multiploCent. El sobrante se pierde.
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
  for (const g of agruparPorPuntos(validas)) {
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
