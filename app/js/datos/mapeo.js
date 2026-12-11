/**
 * Traducción entre el motor de reglas (app/js/dominio/) y el esquema de Supabase.
 * Funciones puras, sin red: el cliente de Supabase (fase 4/5) solo transporta estos objetos.
 * @module datos/mapeo
 */
import { puntosACentesimas, centesimasAPuntos } from '../dominio/puntos.js';

/** Parámetros de public.publicar_jornada a partir de una jornada calculada por el motor. */
export function argumentosPublicarJornada(jornada, detallePenalizaciones = jornada.penalizaciones) {
  if (jornada.origen !== 'calculado') throw new Error('Solo se publican jornadas calculadas');
  return {
    p_temporada: jornada.temporadaId,
    p_numero: jornada.numero,
    p_puntuaciones: jornada.puntuaciones.map((p) => ({
      participante_id: p.participanteId,
      // Texto decimal exacto: evita que JSON/float altere el valor en tránsito.
      puntos: puntosATexto(p.puntos),
      saldo_negativo: p.saldoNegativo === true, // D11
    })),
    p_penalizaciones: detallePenalizaciones.map((p) => ({
      participante_id: p.participanteId,
      importe_cent: p.importeCent,
      ...(p.posicionDesde ? { posicion_desde: p.posicionDesde, posicion_hasta: p.posicionHasta } : {}),
    })),
    p_regla_id: jornada.reglaId,
  };
}

/** Parámetros de public.importar_jornada_historica. */
export function argumentosImportarHistorica(jornada) {
  if (jornada.origen !== 'historico') throw new Error('Solo se importan jornadas históricas');
  return {
    p_temporada: jornada.temporadaId,
    p_numero: jornada.numero,
    p_penalizaciones: jornada.penalizaciones.map((p) => ({ participante_id: p.participanteId, importe_cent: p.importeCent })),
  };
}

/**
 * Reconstruye las jornadas del motor a partir de filas de Supabase.
 * @param {{ temporada_id: string, numero: number, estado: string, origen: string|null, regla_id: string|null }[]} filasJornadas
 * @param {{ temporada_id: string, jornada: number, participante_id: string, puntos: number|string, saldo_negativo?: boolean }[]} filasPuntuaciones
 * @param {{ temporada_id: string, jornada: number, participante_id: string, importe_cent: number }[]} filasPenalizaciones
 */
export function jornadasDesdeFilas(filasJornadas, filasPuntuaciones, filasPenalizaciones) {
  const clave = (t, n) => `${t}#${n}`;
  const puntos = new Map();
  for (const f of filasPuntuaciones) {
    const k = clave(f.temporada_id, f.jornada);
    if (!puntos.has(k)) puntos.set(k, []);
    // PostgREST devuelve numeric como número o texto: se normaliza sin pasar por aritmética float.
    const p = { participanteId: f.participante_id, puntos: centesimasAPuntos(puntosACentesimas(f.puntos)) };
    if (f.saldo_negativo === true) p.saldoNegativo = true; // D11
    puntos.get(k).push(p);
  }
  const pen = new Map();
  for (const f of filasPenalizaciones) {
    const k = clave(f.temporada_id, f.jornada);
    if (!pen.has(k)) pen.set(k, []);
    pen.get(k).push({ participanteId: f.participante_id, importeCent: Number(f.importe_cent) });
  }
  return filasJornadas
    .map((j) => {
      const k = clave(j.temporada_id, j.numero);
      return {
        temporadaId: j.temporada_id,
        numero: j.numero,
        estado: j.estado,
        origen: j.origen,
        puntuaciones: puntos.get(k) ?? null,
        penalizaciones: pen.get(k) ?? [],
        reglaId: j.regla_id,
      };
    })
    .sort((a, b) => a.numero - b.numero);
}

/**
 * Iniciales de presentación: 3 primeras letras del nombre, sin tildes, en mayúsculas (A13).
 * La misma función genera las de la migración de datos, así que ambas fuentes coinciden.
 */
export function inicialesDe(nombre) {
  return nombre.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();
}

/** Puntos como texto decimal exacto con 2 decimales a partir de centésimas (sin aritmética float). */
export function puntosATexto(puntos) {
  const c = puntosACentesimas(puntos);
  const abs = Math.abs(c);
  return `${c < 0 ? '-' : ''}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Parámetros de public.guardar_jornada_parcial (D13): solo puntos, sin penalizaciones. */
export function argumentosJornadaParcial(jornada) {
  if (jornada.estado !== 'parcial') throw new Error('Solo para jornadas parciales');
  return {
    p_temporada: jornada.temporadaId,
    p_numero: jornada.numero,
    p_puntuaciones: jornada.puntuaciones.map((p) => ({
      participante_id: p.participanteId, puntos: puntosATexto(p.puntos), saldo_negativo: p.saldoNegativo === true,
    })),
  };
}

/** Parámetros de public.anadir_puntos_historicos (las penalizaciones históricas no se envían: no cambian). */
export function argumentosPuntosHistoricos(jornada) {
  if (jornada.origen !== 'historico') throw new Error('Solo para jornadas históricas');
  return {
    p_temporada: jornada.temporadaId,
    p_numero: jornada.numero,
    p_puntuaciones: jornada.puntuaciones.map((p) => ({
      participante_id: p.participanteId, puntos: puntosATexto(p.puntos), saldo_negativo: p.saldoNegativo === true,
    })),
  };
}
