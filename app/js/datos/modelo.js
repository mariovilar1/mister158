/**
 * Modelo de presentación: todo lo que muestran las vistas, calculado UNA vez con el motor de reglas.
 * @module datos/modelo
 */
import {
  resumenEconomico, clasificacionGeneral, clasificacionJornada, evolucionPenalizaciones,
  rachasSinPenalizacion, posicionesEconomicas, resumenPuntos, extremos, REGLA_2026_27, tienePuntos, tienePuntosParciales,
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
    hayPuntos: jornadas.some((j) => tienePuntos(j) || tienePuntosParciales(j)),
    // Clasificación de cada jornada con puntos (para el ganador y el detalle). Sin puntos no hay entrada.
    // D13: las parciales también, marcadas como provisionales (sin ganador ni penalizaciones).
    porJornada: new Map(jornadas.filter((j) => tienePuntos(j) || tienePuntosParciales(j))
      .map((j) => [j.numero, clasificacionJornada(j, plantilla)])),
    parciales: jornadas.filter((j) => j.estado === 'parcial').map((j) => j.numero),
    eco,
    filaEco,
    general: clasificacionGeneral(jornadas, plantilla),
    evol: evolucionPenalizaciones(jornadas, plantilla),
    rachas: rachasSinPenalizacion(jornadas, plantilla),
    puntos: resumenPuntos(jornadas, plantilla),
    posEco: posicionesEconomicas(eco.filas),
    extremosPen: extremos(eco.filas, (f) => f.penalizadoCent),
    extremosVeces: extremos(eco.filas, (f) => f.jornadasPenalizado),
    regla: REGLA_2026_27,
    nombre: (id) => porId.get(id)?.nombre ?? id,
  };
}
