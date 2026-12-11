/**
 * Clasificaciones por jornada y general.
 * Sin puntuaciones no hay clasificación: se devuelve null, nunca ceros.
 * Las sumas y comparaciones se hacen en centésimas enteras (D7); la salida `puntos` es un número
 * con como mucho 2 decimales, apto para formatearPuntos(puntosACentesimas(x)).
 * @module dominio/clasificacion
 */
import { agruparPorPuntos, validarPuntuacionesCompletas } from './puntuaciones.js';
import { centesimasAPuntos } from './puntos.js';
import { tienePuntos } from './jornadas.js';
import { gruposDePosicion } from './penalizaciones.js';

/** Posición de cada participante (ranking "1-2-2-4") a partir de un mapa id -> centésimas. */
function rankingDesdeTotales(totales) {
  const grupos = agruparPorPuntos([...totales].map(([participanteId, centesimas]) => ({ participanteId, centesimas })));
  const posicion = new Map();
  for (const g of grupos) for (const id of g.ids) posicion.set(id, g.posicionDesde);
  return posicion;
}

/**
 * Clasificación de una jornada con sus penalizaciones.
 * D11: quien no puntúa por saldo negativo ocupa las últimas posiciones (las mismas que para penalizar).
 * @param {import('./jornadas.js').Jornada} jornada
 * @param {string[]} plantilla
 */
export function clasificacionJornada(jornada, plantilla) {
  const penal = new Map(jornada.penalizaciones.map((p) => [p.participanteId, p.importeCent]));
  if (!tienePuntos(jornada)) {
    return {
      conPuntos: false,
      filas: plantilla.map((id) => ({ participanteId: id, puntos: null, posicion: null, penalizacionCent: penal.get(id) ?? 0 })),
    };
  }
  const validas = validarPuntuacionesCompletas(jornada.puntuaciones, plantilla);
  const pos = new Map();
  for (const g of gruposDePosicion(validas)) for (const id of g.ids) pos.set(id, g.posicionDesde);
  const filas = validas
    .map((p) => ({
      participanteId: p.participanteId, puntos: p.puntos, saldoNegativo: p.saldoNegativo === true,
      posicion: pos.get(p.participanteId), penalizacionCent: penal.get(p.participanteId) ?? 0,
    }))
    .sort((a, b) => a.posicion - b.posicion || a.participanteId.localeCompare(b.participanteId));
  return { conPuntos: true, filas };
}

/**
 * Clasificación general acumulada.
 * @param {import('./jornadas.js').Jornada[]} jornadas de UNA temporada
 * @param {string[]} plantilla
 */
export function clasificacionGeneral(jornadas, plantilla) {
  const publicadas = jornadas.filter((j) => j.estado === 'publicada').sort((a, b) => a.numero - b.numero);
  const conPuntos = publicadas.filter(tienePuntos);
  const jornadasSinPuntos = publicadas.filter((j) => !tienePuntos(j)).map((j) => j.numero);

  const acumular = (lista) => {
    const tot = new Map(plantilla.map((id) => [id, 0]));
    for (const j of lista) {
      for (const p of validarPuntuacionesCompletas(j.puntuaciones, plantilla)) tot.set(p.participanteId, tot.get(p.participanteId) + p.centesimas);
    }
    return tot;
  };

  if (conPuntos.length === 0) {
    return {
      sinDatos: true,
      completa: false,
      jornadasConPuntos: [],
      jornadasSinPuntos,
      lideres: [],
      empateEnCabeza: false,
      filas: plantilla.map((id) => ({ participanteId: id, puntos: null, posicion: null, diferenciaLider: null, posicionAnterior: null, cambio: null })),
    };
  }

  const totales = acumular(conPuntos);
  const posicion = rankingDesdeTotales(totales);
  const posicionAnterior = conPuntos.length >= 2 ? rankingDesdeTotales(acumular(conPuntos.slice(0, -1))) : null;
  const maximo = Math.max(...totales.values());
  const lideres = [...totales].filter(([, pts]) => pts === maximo).map(([id]) => id).sort();

  const filas = plantilla
    .map((id) => {
      const anterior = posicionAnterior ? posicionAnterior.get(id) : null;
      return {
        participanteId: id,
        puntos: centesimasAPuntos(totales.get(id)),
        posicion: posicion.get(id),
        diferenciaLider: centesimasAPuntos(maximo - totales.get(id)),
        posicionAnterior: anterior,
        cambio: anterior === null ? null : anterior - posicion.get(id),
      };
    })
    .sort((a, b) => a.posicion - b.posicion || a.participanteId.localeCompare(b.participanteId));

  return {
    sinDatos: false,
    completa: jornadasSinPuntos.length === 0,
    jornadasConPuntos: conPuntos.map((j) => j.numero),
    jornadasSinPuntos,
    lideres,
    empateEnCabeza: lideres.length > 1,
    filas,
  };
}
