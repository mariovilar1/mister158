/**
 * Cierre de temporada y determinación del campeón.
 * El criterio de desempate (D2) está pendiente: con empate en cabeza NO se asigna campeón.
 * @module dominio/temporada
 */
import { clasificacionGeneral } from './clasificacion.js';

export const MOTIVO_BLOQUEO = Object.freeze({
  YA_CERRADA: 'temporada_ya_cerrada',
  JORNADAS_PENDIENTES: 'jornadas_pendientes',
  JORNADAS_SIN_PUNTOS: 'jornadas_sin_puntos',
  JORNADAS_PARCIALES: 'jornadas_parciales',
  EMPATE_EN_CABEZA: 'empate_en_cabeza',
});

export class CierreBloqueadoError extends Error {
  constructor(motivos) {
    super(`No se puede cerrar la temporada: ${motivos.join(', ')}`);
    this.name = 'CierreBloqueadoError';
    this.motivos = motivos;
  }
}

/**
 * @typedef {{ id: string, nombre: string, jornadasTotal: number, estado: 'activa' | 'cerrada', campeonId: string | null }} Temporada
 */

/**
 * Comprueba si la temporada puede cerrarse y quién sería el campeón.
 * @param {Temporada} temporada
 * @param {import('./jornadas.js').Jornada[]} jornadas
 * @param {string[]} plantilla
 */
export function validarCierre(temporada, jornadas, plantilla) {
  const propias = jornadas.filter((j) => j.temporadaId === temporada.id);
  const motivos = [];
  if (temporada.estado === 'cerrada') motivos.push(MOTIVO_BLOQUEO.YA_CERRADA);
  const publicadas = new Set(propias.filter((j) => j.estado === 'publicada').map((j) => j.numero));
  const pendientes = [];
  for (let n = 1; n <= temporada.jornadasTotal; n++) if (!publicadas.has(n)) pendientes.push(n);
  if (pendientes.length > 0) motivos.push(MOTIVO_BLOQUEO.JORNADAS_PENDIENTES);

  // D13: con jornadas parciales no se cierra (aunque la base de datos ya lo impide por no estar publicadas).
  const parciales = propias.filter((j) => j.estado === 'parcial').map((j) => j.numero).sort((a, b) => a - b);
  if (parciales.length > 0) motivos.push(MOTIVO_BLOQUEO.JORNADAS_PARCIALES);
  const general = clasificacionGeneral(propias, plantilla);
  if (general.sinDatos || general.jornadasSinPuntos.length > 0) motivos.push(MOTIVO_BLOQUEO.JORNADAS_SIN_PUNTOS);
  if (general.empateEnCabeza) motivos.push(MOTIVO_BLOQUEO.EMPATE_EN_CABEZA);

  return {
    puedeCerrar: motivos.length === 0,
    motivos,
    jornadasPendientes: pendientes,
    jornadasSinPuntos: general.jornadasSinPuntos,
    jornadasParciales: parciales,
    empatadosEnCabeza: general.empateEnCabeza ? general.lideres : [],
    campeonId: motivos.length === 0 ? general.lideres[0] : null,
  };
}

/**
 * Devuelve la temporada cerrada con su campeón, o lanza CierreBloqueadoError.
 * @returns {Temporada}
 */
export function cerrarTemporada(temporada, jornadas, plantilla) {
  const v = validarCierre(temporada, jornadas, plantilla);
  if (!v.puedeCerrar) throw new CierreBloqueadoError(v.motivos);
  return { ...temporada, estado: 'cerrada', campeonId: v.campeonId };
}
