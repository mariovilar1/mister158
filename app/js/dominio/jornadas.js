/**
 * Ciclo de vida de una jornada: importación histórica, publicación y edición.
 * Las penalizaciones se guardan como instantánea al publicar (no se recalculan al leer),
 * de modo que un cambio posterior de regla o de otra jornada no altera el histórico.
 * Todas las funciones son puras: devuelven una jornada nueva y no modifican la recibida.
 * @module dominio/jornadas
 */
import { assertCentimos } from './dinero.js';
import { calcularPenalizaciones } from './penalizaciones.js';
import { REGLA_2026_27, totalPorJornadaCent } from './regla.js';
import { validarPuntuacionesCompletas } from './puntuaciones.js';

/**
 * @typedef {{ participanteId: string, importeCent: number }} ImportePenalizacion
 * @typedef {{
 *   temporadaId: string,
 *   numero: number,
 *   estado: 'pendiente' | 'parcial' | 'publicada',
 *   origen: 'historico' | 'calculado' | null,
 *   puntuaciones: import('./puntuaciones.js').Puntuacion[] | null,
 *   penalizaciones: ImportePenalizacion[],
 *   reglaId: string | null,
 * }} Jornada
 */

/** Puntuación guardable: sin centésimas internas; saldoNegativo solo si es true (D11). */
const soloPuntuacion = ({ participanteId, puntos, saldoNegativo }) =>
  (saldoNegativo === true ? { participanteId, puntos, saldoNegativo: true } : { participanteId, puntos });

export const ORIGEN = Object.freeze({ HISTORICO: 'historico', CALCULADO: 'calculado' });

/**
 * Estados de una jornada (D13). `publicada` es la jornada finalizada.
 * Parcial: puntos provisionales que cuentan en la clasificación general, sin penalizaciones ni efecto económico.
 */
export const ESTADO = Object.freeze({ PENDIENTE: 'pendiente', PARCIAL: 'parcial', PUBLICADA: 'publicada' });

/** Jornada vacía, sin puntos ni penalizaciones. */
export function jornadaPendiente(temporadaId, numero) {
  if (!Number.isSafeInteger(numero) || numero < 1) throw new RangeError('El número de jornada debe ser >= 1');
  return { temporadaId, numero, estado: 'pendiente', origen: null, puntuaciones: null, penalizaciones: [], reglaId: null };
}

/**
 * Importa las penalizaciones históricas de una jornada SIN puntuaciones.
 * Se conservan los importes tal cual (D3), aunque no cuadren con la regla actual.
 * @param {{ temporadaId: string, numero: number, penalizaciones: ImportePenalizacion[] }} datos
 * @param {string[]} plantilla
 * @param {import('./regla.js').Regla} [regla] solo para validar el máximo por jornada
 * @returns {Jornada}
 */
export function importarJornadaHistorica(datos, plantilla, regla = REGLA_2026_27) {
  const base = jornadaPendiente(datos.temporadaId, datos.numero);
  const enPlantilla = new Set(plantilla);
  const vistos = new Set();
  let suma = 0;
  const penalizaciones = datos.penalizaciones.map(({ participanteId, importeCent }) => {
    if (!enPlantilla.has(participanteId)) {
      throw new RangeError(`J${datos.numero}: "${participanteId}" no pertenece a la plantilla`);
    }
    if (vistos.has(participanteId)) throw new RangeError(`J${datos.numero}: "${participanteId}" aparece dos veces`);
    assertCentimos(importeCent, `J${datos.numero} ${participanteId}`);
    if (importeCent <= 0) throw new RangeError(`J${datos.numero}: los importes deben ser > 0`);
    vistos.add(participanteId);
    suma += importeCent;
    return { participanteId, importeCent };
  });
  if (suma > totalPorJornadaCent(regla)) {
    throw new RangeError(`J${datos.numero}: suma ${suma} céntimos, más que el máximo por jornada`);
  }
  return { ...base, estado: 'publicada', origen: ORIGEN.HISTORICO, penalizaciones };
}

export class ParticipanteDesactivadoError extends Error {
  constructor(ids) {
    super(`No se pueden publicar jornadas con participantes desactivados (${ids.join(', ')}): regla pendiente (D8)`);
    this.name = 'ParticipanteDesactivadoError';
    this.ids = ids;
  }
}

/**
 * Publica una jornada a partir de los puntos (o la vuelve a publicar si ya lo estaba: edición).
 * Solo recalcula ESTA jornada. No admite jornadas de origen histórico.
 * D8: si hay participantes desactivados en la temporada no se publica nada (no hay regla aplicable).
 * @param {Jornada} jornada
 * @param {{ desactivados?: string[] }} [opciones]
 * @returns {Jornada}
 */
export function publicarJornada(jornada, puntuaciones, plantilla, regla = REGLA_2026_27, { desactivados = [] } = {}) {
  if (desactivados.length > 0) throw new ParticipanteDesactivadoError(desactivados);
  if (jornada.origen === ORIGEN.HISTORICO) {
    throw new Error(`J${jornada.numero} es histórica: sus penalizaciones no se recalculan (D3). Usa anadirPuntosAJornadaHistorica.`);
  }
  const validas = validarPuntuacionesCompletas(puntuaciones, plantilla);
  const r = calcularPenalizaciones(validas, plantilla, regla);
  return {
    ...jornada,
    estado: 'publicada',
    origen: ORIGEN.CALCULADO,
    puntuaciones: validas.map(soloPuntuacion),
    penalizaciones: r.penalizaciones.map(({ participanteId, importeCent }) => ({ participanteId, importeCent })),
    reglaId: r.reglaId,
  };
}

/**
 * Compara dos listas de penalizaciones por participante.
 * @returns {{ participanteId: string, esperadoCent: number, calculadoCent: number }[]}
 */
export function compararPenalizaciones(esperadas, calculadas) {
  const a = new Map(esperadas.map((p) => [p.participanteId, p.importeCent]));
  const b = new Map(calculadas.map((p) => [p.participanteId, p.importeCent]));
  const ids = [...new Set([...a.keys(), ...b.keys()])].sort();
  return ids
    .map((id) => ({ participanteId: id, esperadoCent: a.get(id) ?? 0, calculadoCent: b.get(id) ?? 0 }))
    .filter((d) => d.esperadoCent !== d.calculadoCent);
}

/**
 * Añade los puntos a una jornada histórica conservando sus penalizaciones (D3: manda el histórico).
 * Devuelve las discrepancias entre lo histórico y lo que daría la regla actual, para avisar.
 * @returns {{ jornada: Jornada, discrepancias: ReturnType<typeof compararPenalizaciones> }}
 */
export function anadirPuntosAJornadaHistorica(jornada, puntuaciones, plantilla, regla = REGLA_2026_27) {
  if (jornada.origen !== ORIGEN.HISTORICO) throw new Error(`J${jornada.numero} no es histórica`);
  const validas = validarPuntuacionesCompletas(puntuaciones, plantilla);
  const calculo = calcularPenalizaciones(validas, plantilla, regla);
  return {
    jornada: { ...jornada, puntuaciones: validas.map(soloPuntuacion) },
    discrepancias: compararPenalizaciones(jornada.penalizaciones, calculo.penalizaciones),
  };
}

/** true si la jornada está publicada (finalizada) y tiene puntos de todos. */
export function tienePuntos(jornada) {
  return jornada.estado === ESTADO.PUBLICADA && Array.isArray(jornada.puntuaciones) && jornada.puntuaciones.length > 0;
}

/** true si la jornada es parcial (D13) y tiene puntos provisionales. */
export function tienePuntosParciales(jornada) {
  return jornada.estado === ESTADO.PARCIAL && Array.isArray(jornada.puntuaciones) && jornada.puntuaciones.length > 0;
}

/**
 * Guarda (o corrige) los puntos provisionales de una jornada no finalizada (D13).
 * Sin penalizaciones: no se calculan hasta que la jornada finaliza (publicarJornada sustituye estos puntos).
 * @param {Jornada} jornada pendiente o parcial, nunca histórica ni publicada
 * @param {import('./puntuaciones.js').Puntuacion[]} puntuaciones de toda la plantilla
 * @param {string[]} plantilla
 * @returns {Jornada}
 */
export function guardarJornadaParcial(jornada, puntuaciones, plantilla) {
  if (jornada.origen === ORIGEN.HISTORICO) throw new Error(`J${jornada.numero} es histórica: no puede ser parcial (D3)`);
  if (jornada.estado === ESTADO.PUBLICADA) throw new Error(`J${jornada.numero} ya está finalizada: no puede volver a parcial`);
  const validas = validarPuntuacionesCompletas(puntuaciones, plantilla);
  return {
    ...jornada,
    estado: ESTADO.PARCIAL,
    origen: null,
    puntuaciones: validas.map(soloPuntuacion),
    penalizaciones: [],
    reglaId: null,
  };
}
