// Filas tal como las devuelve PostgREST para la temporada 2026/27, construidas desde el fixture real
// (J1–J15). Sirven para probar la fuente de Supabase sin red (unitarias y Playwright).
// Los puntos opcionales son SINTÉTICOS: solo para probar la interfaz con puntos, nunca datos reales.
import { CONSULTAS } from '../../app/js/datos/fuente-supabase.js';
import { inicialesDe } from '../../app/js/datos/mapeo.js';
import { eurosACentimos } from '../../app/js/dominio/index.js';

/**
 * @param {object} fx fixture histórico (JSON)
 * @param {{ puntosSinteticos?: Record<number, Record<string, number>> }} [opciones] jornada -> { id: puntos }
 */
export function filasDesdeFixture(fx, { puntosSinteticos = {}, parciales = [] } = {}) {
  const t = fx.temporada;
  const publicadas = new Set(fx.jornadas.map((j) => j.numero));
  return {
    temporada: [{ id: t.id, nombre: t.nombre, jornadas_total: t.jornadasTotal, estado: t.estado, campeon_id: t.campeonId, regla_id: 'v1-cola-5-4-3-2-redondeo-abajo-0,05', redondeo_multiplo_cent: 5 }],
    tramos: [500, 400, 300, 200].map((importe_cent, i) => ({ posicion_desde_cola: i + 1, importe_cent })),
    plantilla: fx.participantes.map((p) => ({
      participante_id: p.id, alias: null, activo: true, participantes: { nombre: p.nombre, iniciales: inicialesDe(p.nombre) },
    })),
    jornadas: Array.from({ length: t.jornadasTotal }, (_, i) => ({
      temporada_id: t.id, numero: i + 1,
      estado: publicadas.has(i + 1) ? 'publicada' : parciales.includes(i + 1) ? 'parcial' : 'pendiente',
      origen: publicadas.has(i + 1) ? 'historico' : null,
      regla_id: null,
    })),
    puntuaciones: Object.entries(puntosSinteticos).flatMap(([n, mapa]) =>
      Object.entries(mapa).map(([id, puntos]) => ({ temporada_id: t.id, jornada: Number(n), participante_id: id, puntos }))),
    penalizaciones: fx.jornadas.flatMap((j) => j.penalizaciones.map((p) => ({
      temporada_id: t.id, jornada: j.numero, participante_id: p.participanteId, importe_cent: eurosACentimos(p.importe),
    }))),
    pagos: [],
  };
}

/** Respuesta simulada para una ruta REST ("tabla?query") de las CONSULTAS de la web. */
export function responderConsulta(filas, rutaYQuery) {
  const tabla = rutaYQuery.split('?')[0];
  const id = filas.temporada[0].id;
  const mapa = {
    [CONSULTAS.temporada]: filas.temporada,
    [CONSULTAS.plantilla(id)]: filas.plantilla,
    [CONSULTAS.jornadas(id)]: filas.jornadas,
    [CONSULTAS.puntuaciones(id)]: filas.puntuaciones,
    [CONSULTAS.penalizaciones(id)]: filas.penalizaciones,
    [CONSULTAS.pagos(id)]: filas.pagos,
    [CONSULTAS.tramos(id)]: filas.tramos,
    [CONSULTAS.pagosDetalle(id)]: filas.pagos.map((p, i) => ({ id: i + 1, participante_id: p.participante_id, importe_cent: p.importe_cent, fecha: '2027-06-01' })),
    [CONSULTAS.temporadas]: filas.temporada.map(({ id: tid, nombre, estado }) => ({ id: tid, nombre, estado })),
    [CONSULTAS.participantes]: filas.plantilla.map((f) => ({ id: f.participante_id, nombre: f.participantes.nombre, iniciales: f.participantes.iniciales })),
  };
  return { tabla, cuerpo: mapa[decodeURIComponent(rutaYQuery)] ?? null };
}
