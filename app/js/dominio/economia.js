/**
 * Economía de una temporada. Distingue:
 *  - penalizado: suma de penalizaciones publicadas.
 *  - exento: penalizaciones condonadas al campeón (solo con la temporada cerrada).
 *  - exigible = penalizado - exento.
 *  - pagado: pagos registrados (solo con la temporada cerrada).
 *  - pendiente = exigible - pagado (nunca negativo; el exceso se informa aparte).
 *  - presupuesto de la cena = total cobrado.
 * La exención del campeón NO se redistribuye entre los demás.
 * @module dominio/economia
 */
import { assertCentimos } from './dinero.js';

export class TemporadasMezcladasError extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = 'TemporadasMezcladasError';
  }
}

/**
 * @param {{
 *   temporada: import('./temporada.js').Temporada,
 *   plantilla: string[],
 *   jornadas: import('./jornadas.js').Jornada[],
 *   pagos?: { temporadaId: string, participanteId: string, importeCent: number }[],
 * }} datos
 */
export function resumenEconomico({ temporada, plantilla, jornadas, pagos = [] }) {
  for (const j of jornadas) {
    if (j.temporadaId !== temporada.id) throw new TemporadasMezcladasError(`J${j.numero} pertenece a otra temporada`);
  }
  for (const p of pagos) {
    if (p.temporadaId !== temporada.id) throw new TemporadasMezcladasError('Hay pagos de otra temporada');
  }
  const cerrada = temporada.estado === 'cerrada';
  if (pagos.length > 0 && !cerrada) throw new Error('Los pagos solo se registran con la temporada cerrada');
  if (cerrada && temporada.campeonId && !plantilla.includes(temporada.campeonId)) {
    throw new RangeError('El campeón no pertenece a la plantilla');
  }

  const fila = (id) => ({ participanteId: id, penalizadoCent: 0, jornadasPenalizado: 0, exentoCent: 0, exigibleCent: 0, pagadoCent: 0, pendienteCent: 0, excesoCent: 0 });
  const filas = new Map(plantilla.map((id) => [id, fila(id)]));

  for (const j of jornadas) {
    if (j.estado !== 'publicada') continue;
    for (const p of j.penalizaciones) {
      const f = filas.get(p.participanteId);
      if (!f) throw new RangeError(`"${p.participanteId}" no pertenece a la plantilla`);
      f.penalizadoCent += assertCentimos(p.importeCent);
      f.jornadasPenalizado += 1;
    }
  }
  for (const p of pagos) {
    const f = filas.get(p.participanteId);
    if (!f) throw new RangeError(`"${p.participanteId}" no pertenece a la plantilla`);
    assertCentimos(p.importeCent);
    if (p.importeCent <= 0) throw new RangeError('Los pagos deben ser > 0');
    f.pagadoCent += p.importeCent;
  }

  for (const f of filas.values()) {
    f.exentoCent = cerrada && temporada.campeonId === f.participanteId ? f.penalizadoCent : 0;
    f.exigibleCent = f.penalizadoCent - f.exentoCent;
    f.pendienteCent = Math.max(f.exigibleCent - f.pagadoCent, 0);
    f.excesoCent = Math.max(f.pagadoCent - f.exigibleCent, 0);
  }

  const lista = [...filas.values()].sort((a, b) => b.penalizadoCent - a.penalizadoCent || a.participanteId.localeCompare(b.participanteId));
  const suma = (k) => lista.reduce((acc, f) => acc + f[k], 0);
  return {
    temporadaId: temporada.id,
    cerrada,
    campeonId: cerrada ? temporada.campeonId : null,
    filas: lista,
    totales: {
      penalizadoCent: suma('penalizadoCent'),
      exentoCent: suma('exentoCent'),
      exigibleCent: suma('exigibleCent'),
      pagadoCent: suma('pagadoCent'),
      pendienteCent: suma('pendienteCent'),
      excesoCent: suma('excesoCent'),
      presupuestoCenaCent: suma('pagadoCent'),
    },
  };
}
