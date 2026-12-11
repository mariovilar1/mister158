/**
 * Previsión del bote (D5, aprobada con ajustes el 11/12/2026).
 * Distingue cinco magnitudes y nunca mezcla previsiones con cantidades definitivas:
 *  - penalizadoRealCent: penalizaciones acumuladas reales (definitivo).
 *  - boteBrutoMaxTeoricoCent: penalizado + importe máximo por jornada × jornadas restantes (máximo teórico:
 *    el redondeo hacia abajo de los empates puede reducirlo).
 *  - previsionPenalizacionesCampeonCent: penalizado del líder + su media por jornada jugada × jornadas restantes
 *    (redondeo a la baja al céntimo). INDETERMINADA (null) si no hay líder único.
 *  - previsionNetaCenaCent: bruto máximo − previsión del campeón. INDETERMINADA (null) si la anterior lo es.
 *  - recaudadoCent: dinero efectivamente cobrado (definitivo).
 * @module dominio/prevision
 */
import { clasificacionGeneral } from './clasificacion.js';
import { resumenEconomico } from './economia.js';
import { REGLA_2026_27, totalPorJornadaCent } from './regla.js';

export const MOTIVO_INDETERMINADA = Object.freeze({
  SIN_PUNTOS: 'sin_puntos',
  EMPATE_EN_CABEZA: 'empate_en_cabeza',
});

export function previsionBote({ temporada, plantilla, jornadas, pagos = [], regla = REGLA_2026_27 }) {
  const propias = jornadas.filter((j) => j.temporadaId === temporada.id);
  const jugadas = propias.filter((j) => j.estado === 'publicada').length;
  const restantes = Math.max(temporada.jornadasTotal - jugadas, 0);
  const eco = resumenEconomico({ temporada, plantilla, jornadas: propias, pagos });
  const penalizadoRealCent = eco.totales.penalizadoCent;
  const boteBrutoMaxTeoricoCent = penalizadoRealCent + totalPorJornadaCent(regla) * restantes;

  const general = clasificacionGeneral(propias, plantilla);
  const liderId = !general.sinDatos && general.lideres.length === 1 ? general.lideres[0] : null;
  const motivoIndeterminada = liderId
    ? null
    : general.sinDatos ? MOTIVO_INDETERMINADA.SIN_PUNTOS : MOTIVO_INDETERMINADA.EMPATE_EN_CABEZA;

  let previsionPenalizacionesCampeonCent = null;
  if (liderId) {
    const acum = eco.filas.find((f) => f.participanteId === liderId).penalizadoCent;
    const extra = jugadas > 0 ? Math.floor((acum * restantes) / jugadas) : 0;
    previsionPenalizacionesCampeonCent = acum + extra;
  }
  return {
    jornadasJugadas: jugadas,
    jornadasRestantes: restantes,
    penalizadoRealCent,
    boteBrutoMaxTeoricoCent,
    liderId,
    motivoIndeterminada,
    previsionPenalizacionesCampeonCent,
    previsionNetaCenaCent: previsionPenalizacionesCampeonCent === null ? null : boteBrutoMaxTeoricoCent - previsionPenalizacionesCampeonCent,
    recaudadoCent: eco.totales.pagadoCent,
  };
}
