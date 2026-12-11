/**
 * Clasificaciones por jornada y general.
 * Sin puntuaciones no hay clasificación: se devuelve null, nunca ceros.
 * Las sumas y comparaciones se hacen en centésimas enteras (D7); la salida `puntos` es un número
 * con como mucho 2 decimales, apto para formatearPuntos(puntosACentesimas(x)).
 * @module dominio/clasificacion
 */
import { agruparPorPuntos, validarPuntuacionesCompletas } from './puntuaciones.js';
import { centesimasAPuntos } from './puntos.js';
import { tienePuntos, tienePuntosParciales } from './jornadas.js';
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
 * D13: una jornada parcial se clasifica con sus puntos provisionales (`provisional: true`) y sin penalizaciones.
 * @param {import('./jornadas.js').Jornada} jornada
 * @param {string[]} plantilla
 */
export function clasificacionJornada(jornada, plantilla) {
  const provisional = tienePuntosParciales(jornada);
  const penal = new Map(provisional ? [] : jornada.penalizaciones.map((p) => [p.participanteId, p.importeCent]));
  if (!tienePuntos(jornada) && !provisional) {
    return {
      conPuntos: false,
      provisional: false,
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
  return { conPuntos: true, provisional, filas };
}

/**
 * Clasificación general acumulada. D13: suma también los puntos provisionales de las jornadas parciales y lo indica
 * (`provisional`, `jornadasParciales`); una general con parciales no está completa.
 * @param {import('./jornadas.js').Jornada[]} jornadas de UNA temporada
 * @param {string[]} plantilla
 */
export function clasificacionGeneral(jornadas, plantilla) {
  const publicadas = jornadas.filter((j) => j.estado === 'publicada').sort((a, b) => a.numero - b.numero);
  const parciales = jornadas.filter(tienePuntosParciales);
  const conPuntos = [...publicadas.filter(tienePuntos), ...parciales].sort((a, b) => a.numero - b.numero);
  const jornadasSinPuntos = publicadas.filter((j) => !tienePuntos(j)).map((j) => j.numero);
  const jornadasParciales = parciales.map((j) => j.numero).sort((a, b) => a - b);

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
      provisional: false,
      jornadasConPuntos: [],
      jornadasSinPuntos,
      jornadasParciales,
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
    completa: jornadasSinPuntos.length === 0 && jornadasParciales.length === 0,
    provisional: jornadasParciales.length > 0,
    jornadasConPuntos: conPuntos.map((j) => j.numero),
    jornadasSinPuntos,
    jornadasParciales,
    lideres,
    empateEnCabeza: lideres.length > 1,
    filas,
  };
}
