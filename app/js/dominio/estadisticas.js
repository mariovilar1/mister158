/**
 * Estadísticas económicas que solo dependen de las penalizaciones publicadas (no de los puntos).
 * Las estadísticas deportivas (récords, victorias, últimas posiciones, medias) exigen puntos: hasta que existan,
 * las vistas muestran un estado vacío y estas funciones no las deducen de los importes (las posiciones
 * históricas son desconocidas, A13).
 * @module dominio/estadisticas
 */
import { assertCentimos } from './dinero.js';
import { puntosACentesimas } from './puntos.js';

const publicadasOrdenadas = (jornadas) =>
  jornadas.filter((j) => j.estado === 'publicada').sort((a, b) => a.numero - b.numero);

/**
 * Evolución jornada a jornada de las penalizaciones de cada participante.
 * @returns {Map<string, { numero: number, importeCent: number, acumuladoCent: number }[]>}
 */
export function evolucionPenalizaciones(jornadas, plantilla) {
  const res = new Map(plantilla.map((id) => [id, []]));
  const acum = new Map(plantilla.map((id) => [id, 0]));
  for (const j of publicadasOrdenadas(jornadas)) {
    const importes = new Map(j.penalizaciones.map((p) => [p.participanteId, assertCentimos(p.importeCent)]));
    for (const id of plantilla) {
      const importeCent = importes.get(id) ?? 0;
      acum.set(id, acum.get(id) + importeCent);
      res.get(id).push({ numero: j.numero, importeCent, acumuladoCent: acum.get(id) });
    }
  }
  return res;
}

/** Bote acumulado tras cada jornada publicada: [{ numero, totalCent, acumuladoCent }]. */
export function evolucionBote(jornadas) {
  let acumuladoCent = 0;
  return publicadasOrdenadas(jornadas).map((j) => {
    const totalCent = j.penalizaciones.reduce((s, p) => s + assertCentimos(p.importeCent), 0);
    acumuladoCent += totalCent;
    return { numero: j.numero, totalCent, acumuladoCent };
  });
}

/**
 * Rachas de jornadas publicadas consecutivas SIN penalización.
 * `actual` cuenta desde la última jornada publicada hacia atrás; `maxima` es la más larga, con su intervalo
 * (la primera si hay varias iguales). Sin jornadas publicadas, todo es 0 y el intervalo null.
 * @returns {Map<string, { actual: number, maxima: number, desde: number|null, hasta: number|null }>}
 */
export function rachasSinPenalizacion(jornadas, plantilla) {
  const lista = publicadasOrdenadas(jornadas);
  const res = new Map();
  for (const id of plantilla) {
    let actual = 0;
    let inicio = null;
    let mejor = { maxima: 0, desde: null, hasta: null };
    for (const j of lista) {
      const penalizado = j.penalizaciones.some((p) => p.participanteId === id && p.importeCent > 0);
      if (penalizado) {
        actual = 0;
        inicio = null;
      } else {
        if (actual === 0) inicio = j.numero;
        actual += 1;
        if (actual > mejor.maxima) mejor = { maxima: actual, desde: inicio, hasta: j.numero };
      }
    }
    res.set(id, { actual, ...mejor });
  }
  return res;
}

/**
 * Máximo y mínimo de un valor entero por participante, con TODOS los empatados.
 * @param {{ participanteId: string }[]} filas
 * @param {(fila: object) => number} valor
 */
export function extremos(filas, valor) {
  if (filas.length === 0) return { max: null, min: null };
  const valores = filas.map((f) => ({ id: f.participanteId, v: valor(f) }));
  const vmax = Math.max(...valores.map((x) => x.v));
  const vmin = Math.min(...valores.map((x) => x.v));
  const ids = (v) => valores.filter((x) => x.v === v).map((x) => x.id).sort();
  return { max: { valor: vmax, ids: ids(vmax) }, min: { valor: vmin, ids: ids(vmin) } };
}

/**
 * Posición en la clasificación económica (más penalizado = 1) con empates "1-2-2-4".
 * @param {{ participanteId: string, penalizadoCent: number }[]} filas
 * @returns {Map<string, number>}
 */
export function posicionesEconomicas(filas) {
  const orden = [...filas].sort((a, b) => b.penalizadoCent - a.penalizadoCent);
  const pos = new Map();
  orden.forEach((f, i) => {
    const anterior = orden[i - 1];
    pos.set(f.participanteId, anterior && anterior.penalizadoCent === f.penalizadoCent ? pos.get(anterior.participanteId) : i + 1);
  });
  return pos;
}

/**
 * Puntos de cada participante en las jornadas FINALIZADAS: máxima (con todas las jornadas en que la logró) y media.
 * D13: las parciales no cuentan (sus puntos son provisionales). Sin jornadas con puntos: null, nunca 0.
 * La media se redondea a la centésima más cercana (solo presentación; los puntos no son dinero).
 * @returns {Map<string, { maxCent: number, jornadasMax: number[], mediaCent: number, jornadas: number } | null>}
 */
export function resumenPuntos(jornadas, plantilla) {
  const res = new Map(plantilla.map((id) => [id, null]));
  const suma = new Map();
  for (const j of publicadasOrdenadas(jornadas)) {
    if (!Array.isArray(j.puntuaciones) || j.puntuaciones.length === 0) continue;
    for (const p of j.puntuaciones) {
      if (!res.has(p.participanteId)) continue;
      const c = puntosACentesimas(p.puntos);
      const r = res.get(p.participanteId);
      suma.set(p.participanteId, (suma.get(p.participanteId) ?? 0) + c);
      if (!r) res.set(p.participanteId, { maxCent: c, jornadasMax: [j.numero], mediaCent: 0, jornadas: 1 });
      else {
        r.jornadas += 1;
        if (c > r.maxCent) { r.maxCent = c; r.jornadasMax = [j.numero]; } else if (c === r.maxCent) r.jornadasMax.push(j.numero);
      }
    }
  }
  for (const [id, r] of res) if (r) r.mediaCent = Math.round(suma.get(id) / r.jornadas);
  return res;
}
