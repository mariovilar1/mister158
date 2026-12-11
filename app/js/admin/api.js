/**
 * Escrituras y lecturas autenticadas contra la API de Supabase (PostgREST) con el token del administrador.
 * Una escritura que RLS filtra sin error (0 filas) se trata como fallo: nunca se da por guardada.
 * @module admin/api
 */

export class ApiError extends Error {
  constructor(mensaje, codigo) {
    super(mensaje);
    this.name = 'ApiError';
    this.codigo = codigo;
  }
}

function mensajeDe(datos, estado) {
  if (datos?.code === '42501' || estado === 403) return 'Sin permiso. Vuelve a entrar con el código de verificación.';
  if (datos?.code === 'P0001' || datos?.code === '23514' || datos?.code === '23505') return datos.message;
  return datos?.message || `Error ${estado} al guardar.`;
}

/**
 * @param {{ url: string, clavePublicable: string }} conexion
 * @param {ReturnType<import('./auth.js').crearAuth>} auth
 * @param {typeof fetch} [pedir]
 */
export function crearApi({ url, clavePublicable }, auth, pedir = fetch) {
  async function llamar(ruta, { metodo = 'GET', cuerpo, prefer } = {}, reintento = true) {
    const resp = await pedir(`${url}/rest/v1/${ruta}`, {
      method: metodo,
      headers: {
        apikey: clavePublicable,
        Authorization: `Bearer ${await auth.token()}`,
        Accept: 'application/json',
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(prefer ? { Prefer: prefer } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    const texto = await resp.text();
    const datos = texto ? JSON.parse(texto) : null;
    if (resp.status === 401) {
      if (reintento) {
        await auth.renovar();
        return llamar(ruta, { metodo, cuerpo, prefer }, false);
      }
      throw auth.caducar();
    }
    if (!resp.ok) throw new ApiError(mensajeDe(datos, resp.status), datos?.code);
    return datos;
  }

  const exigirFilas = (filas, que) => {
    if (!Array.isArray(filas) || filas.length === 0) throw new ApiError(`No se ha guardado ${que}: sin permiso o sin cambios.`, '42501');
    return filas;
  };

  return {
    leer: (ruta) => llamar(ruta),
    rpc: (nombre, args = {}) => llamar(`rpc/${nombre}`, { metodo: 'POST', cuerpo: args }),
    insertar: async (tabla, filas, que) => exigirFilas(await llamar(tabla, { metodo: 'POST', cuerpo: filas, prefer: 'return=representation' }), que),
    actualizar: async (tabla, filtro, cambios, que) => exigirFilas(await llamar(`${tabla}?${filtro}`, { metodo: 'PATCH', cuerpo: cambios, prefer: 'return=representation' }), que),
    borrar: async (tabla, filtro, que) => exigirFilas(await llamar(`${tabla}?${filtro}`, { metodo: 'DELETE', prefer: 'return=representation' }), que),
  };
}
