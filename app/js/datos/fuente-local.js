/**
 * Fuente de datos del prototipo: el fixture real (penalizaciones J1–J15, sin puntos).
 * Devuelve la misma forma que devolverá la fuente de Supabase, para que las vistas no cambien.
 * @module datos/fuente-local
 */
import { eurosACentimos, importarJornadaHistorica, jornadaPendiente } from '../dominio/index.js';
import { inicialesDe } from './mapeo.js';

export async function cargarDesdeFixture(url) {
  const resp = await fetch(url, { credentials: 'same-origin' });
  if (!resp.ok) throw new Error(`No se pudieron cargar los datos (${resp.status})`);
  const fx = await resp.json();
  const plantilla = fx.participantes.map((p) => p.id);
  const historicas = new Map(fx.jornadas.map((j) => [j.numero, importarJornadaHistorica({
    temporadaId: fx.temporada.id,
    numero: j.numero,
    penalizaciones: j.penalizaciones.map((p) => ({ participanteId: p.participanteId, importeCent: eurosACentimos(p.importe) })),
  }, plantilla)]));
  const jornadas = Array.from({ length: fx.temporada.jornadasTotal }, (_, i) =>
    historicas.get(i + 1) ?? jornadaPendiente(fx.temporada.id, i + 1));
  return {
    temporada: { id: fx.temporada.id, nombre: fx.temporada.nombre, jornadasTotal: fx.temporada.jornadasTotal, estado: fx.temporada.estado, campeonId: fx.temporada.campeonId },
    participantes: fx.participantes.map((p) => ({ id: p.id, nombre: p.nombre, iniciales: inicialesDe(p.nombre), activo: true })),
    jornadas,
    pagos: [],
  };
}
