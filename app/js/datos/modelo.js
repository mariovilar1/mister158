/**
 * Modelo de presentación: todo lo que muestran las vistas, calculado UNA vez con el motor de reglas.
 * @module datos/modelo
 */
import {
  resumenEconomico, previsionBote, clasificacionGeneral, evolucionPenalizaciones, evolucionBote,
  rachasSinPenalizacion, posicionesEconomicas, extremos, REGLA_2026_27, totalPorJornadaCent,
} from '../dominio/index.js';

export function construirModelo({ temporada, participantes, jornadas, pagos }) {
  const plantilla = participantes.map((p) => p.id);
  const porId = new Map(participantes.map((p) => [p.id, p]));
  const publicadas = jornadas.filter((j) => j.estado === 'publicada');
  const eco = resumenEconomico({ temporada, plantilla, jornadas, pagos });
  const filaEco = new Map(eco.filas.map((f) => [f.participanteId, f]));
  return {
    temporada,
    participantes,
    porId,
    plantilla,
    jornadas,
    publicadas: publicadas.length,
    ultima: publicadas.sort((a, b) => b.numero - a.numero)[0] ?? null,
    hayPuntos: jornadas.some((j) => Array.isArray(j.puntuaciones) && j.puntuaciones.length > 0),
    eco,
    filaEco,
    prev: previsionBote({ temporada, plantilla, jornadas, pagos }),
    general: clasificacionGeneral(jornadas, plantilla),
    evol: evolucionPenalizaciones(jornadas, plantilla),
    bote: evolucionBote(jornadas),
    rachas: rachasSinPenalizacion(jornadas, plantilla),
    posEco: posicionesEconomicas(eco.filas),
    extremosPen: extremos(eco.filas, (f) => f.penalizadoCent),
    extremosVeces: extremos(eco.filas, (f) => f.jornadasPenalizado),
    regla: REGLA_2026_27,
    maxJornadaCent: totalPorJornadaCent(REGLA_2026_27),
    nombre: (id) => porId.get(id)?.nombre ?? id,
  };
}
