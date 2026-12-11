/**
 * Fuente de datos de producción: lectura pública (rol anon) de Supabase por REST (PostgREST).
 * Solo GET de tablas públicas con RLS de lectura; sin sesión, sin escritura y sin dependencias.
 * Devuelve la misma forma que fuente-local.js, así que las vistas no saben de dónde vienen los datos.
 * @module datos/fuente-supabase
 */
import { jornadaPendiente } from '../dominio/index.js';
import { jornadasDesdeFilas } from './mapeo.js';

/** Consultas exactas que hace la web (columnas explícitas: nunca select=*). */
export const CONSULTAS = Object.freeze({
  temporada: 'temporadas?select=id,nombre,jornadas_total,estado,campeon_id,regla_id,redondeo_multiplo_cent&order=id.desc&limit=1',
  plantilla: (t) => `temporada_participantes?select=participante_id,alias,activo,participantes(nombre,iniciales)&temporada_id=eq.${t}`,
  jornadas: (t) => `jornadas?select=temporada_id,numero,estado,origen,regla_id&temporada_id=eq.${t}&order=numero`,
  puntuaciones: (t) => `puntuaciones?select=temporada_id,jornada,participante_id,puntos,saldo_negativo&temporada_id=eq.${t}`,
  penalizaciones: (t) => `penalizaciones?select=temporada_id,jornada,participante_id,importe_cent&temporada_id=eq.${t}`,
  pagos: (t) => `pagos?select=temporada_id,participante_id,importe_cent&temporada_id=eq.${t}`,
  // Solo el panel de administración:
  tramos: (t) => `tramos_penalizacion?select=posicion_desde_cola,importe_cent&temporada_id=eq.${t}&order=posicion_desde_cola`,
  pagosDetalle: (t) => `pagos?select=id,participante_id,importe_cent,fecha&temporada_id=eq.${t}&order=id`,
  temporadas: 'temporadas?select=id,nombre,estado&order=id.desc',
  participantes: 'participantes?select=id,nombre,iniciales&order=nombre',
});

/**
 * Convierte las filas de PostgREST en el modelo de entrada de construirModelo(). Pura y sin red.
 * Las jornadas que aún no existan en la base de datos se tratan como pendientes (nunca como ceros).
 */
export function datosDesdeFilas({ temporada, plantilla, jornadas, puntuaciones, penalizaciones, pagos }) {
  const t = {
    id: temporada.id,
    nombre: temporada.nombre,
    jornadasTotal: temporada.jornadas_total,
    estado: temporada.estado,
    campeonId: temporada.campeon_id ?? null,
    reglaId: temporada.regla_id ?? null,
    redondeoMultiploCent: temporada.redondeo_multiplo_cent ?? null,
  };
  const porNumero = new Map(jornadasDesdeFilas(jornadas, puntuaciones, penalizaciones).map((j) => [j.numero, j]));
  return {
    temporada: t,
    participantes: plantilla
      .map((f) => ({
        id: f.participante_id,
        nombre: f.alias ?? f.participantes.nombre,
        iniciales: f.participantes.iniciales,
        activo: f.activo,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    jornadas: Array.from({ length: t.jornadasTotal }, (_, i) => porNumero.get(i + 1) ?? jornadaPendiente(t.id, i + 1)),
    pagos: pagos.map((p) => ({ temporadaId: p.temporada_id, participanteId: p.participante_id, importeCent: Number(p.importe_cent) })),
  };
}

/**
 * Descarga y adapta los datos de la temporada más reciente.
 * @param {{ url: string, clavePublicable: string }} conexion
 * @param {typeof fetch} [pedir]
 */
export async function cargarDesdeSupabase({ url, clavePublicable }, pedir = fetch) {
  const leer = async (ruta) => {
    const resp = await pedir(`${url}/rest/v1/${ruta}`, {
      headers: { apikey: clavePublicable, Accept: 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    if (!resp.ok) throw new Error(`Supabase respondió ${resp.status} en ${ruta.split('?')[0]}`);
    return resp.json();
  };
  const [temporada] = await leer(CONSULTAS.temporada);
  if (!temporada) throw new Error('No hay ninguna temporada');
  const id = encodeURIComponent(temporada.id);
  const [plantilla, jornadas, puntuaciones, penalizaciones, pagos] = await Promise.all([
    leer(CONSULTAS.plantilla(id)), leer(CONSULTAS.jornadas(id)), leer(CONSULTAS.puntuaciones(id)),
    leer(CONSULTAS.penalizaciones(id)), leer(CONSULTAS.pagos(id)),
  ]);
  return datosDesdeFilas({ temporada, plantilla, jornadas, puntuaciones, penalizaciones, pagos });
}
