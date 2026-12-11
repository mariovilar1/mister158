/**
 * Previsión del bote final (D5, propuesta del plan técnico; se rotula siempre como previsión).
 *  - Bote bruto máximo = penalizado + importe por jornada × jornadas restantes.
 *  - Exención prevista del líder = su penalizado + su media por jornada jugada × jornadas restantes.
 *  - Bote previsto descontando al líder = bruto máximo - exención prevista.
 * Si no hay líder único (sin puntos o empate en cabeza), no se descuenta a nadie.
 * @module dominio/prevision
 */
import { clasificacionGeneral } from './clasificacion.js';
import { resumenEconomico } from './economia.js';
import { REGLA_2026_27, totalPorJornadaCent } from './regla.js';

export function previsionBote({ temporada, plantilla, jornadas, regla = REGLA_2026_27 }) {
  const propias = jornadas.filter((j) => j.temporadaId === temporada.id);
  const jugadas = propias.filter((j) => j.estado === 'publicada').length;
  const restantes = Math.max(temporada.jornadasTotal - jugadas, 0);
  const eco = resumenEconomico({ temporada: { ...temporada, estado: 'activa', campeonId: null }, plantilla, jornadas: propias });
  const boteBrutoMaxCent = eco.totales.penalizadoCent + totalPorJornadaCent(regla) * restantes;

  const general = clasificacionGeneral(propias, plantilla);
  const liderUnico = !general.sinDatos && general.lideres.length === 1 ? general.lideres[0] : null;

  let exencionPrevistaCent = 0;
  if (liderUnico) {
    const acum = eco.filas.find((f) => f.participanteId === liderUnico).penalizadoCent;
    const extra = jugadas > 0 ? Math.floor((acum * restantes) / jugadas) : 0;
    exencionPrevistaCent = acum + extra;
  }
  return {
    jornadasJugadas: jugadas,
    jornadasRestantes: restantes,
    penalizadoActualCent: eco.totales.penalizadoCent,
    boteBrutoMaxCent,
    liderId: liderUnico,
    motivoSinLider: liderUnico ? null : general.sinDatos ? 'sin_puntos' : 'empate_en_cabeza',
    exencionPrevistaCent,
    botePrevistoCent: boteBrutoMaxCent - exencionPrevistaCent,
  };
}
