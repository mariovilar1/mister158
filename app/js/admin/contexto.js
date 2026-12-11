/**
 * Estado del panel: sesión, API y datos de la temporada (recargados tras cada escritura).
 * @module admin/contexto
 */
import { crearAuth } from './auth.js';
import { crearApi } from './api.js';
import { cargarDesdeSupabase, CONSULTAS } from '../datos/fuente-supabase.js';
import { construirModelo } from '../datos/modelo.js';
import { reglaDesdeTramos } from '../dominio/index.js';

/**
 * @param {{ url: string, clavePublicable: string }} conexion
 * @param {{ alCambiar?: () => void, pedir?: typeof fetch }} [op]
 */
export function crearContexto(conexion, { alCambiar = () => {}, pedir = (...a) => fetch(...a) } = {}) {
  const auth = crearAuth(conexion, { pedir });
  const api = crearApi(conexion, auth, pedir);
  const ctx = {
    auth,
    api,
    /** @type {ReturnType<typeof construirModelo> & { regla: object, pagosDetalle: object[], temporadas: object[], todos: object[] } | null} */
    m: null,
    async cargar() {
      const datos = await cargarDesdeSupabase(conexion, pedir);
      const t = encodeURIComponent(datos.temporada.id);
      const [tramos, pagosDetalle, temporadas, todos] = await Promise.all([
        api.leer(CONSULTAS.tramos(t)), api.leer(CONSULTAS.pagosDetalle(t)), api.leer(CONSULTAS.temporadas), api.leer(CONSULTAS.participantes),
      ]);
      const m = construirModelo(datos);
      m.regla = reglaDesdeTramos(datos.temporada.reglaId, tramos, datos.temporada.redondeoMultiploCent);
      m.pagosDetalle = pagosDetalle;
      m.temporadas = temporadas;
      m.todos = todos;
      m.desactivados = m.participantes.filter((p) => p.activo === false).map((p) => p.id);
      ctx.m = m;
      return m;
    },
    /** Tras guardar: recarga el panel y avisa a la web pública para que se actualice. */
    async trasGuardar() {
      await ctx.cargar();
      alCambiar();
    },
  };
  return ctx;
}
