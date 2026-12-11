/**
 * Panel de administración: decide la pantalla según la sesión y pinta las pestañas.
 * Rutas: #admin (jornadas), #admin-jornada-N, #admin-importar, #admin-liga.
 * @module admin/panel
 */
import { h, icono, cabecera } from '../ui/dom.js';
import { aviso } from './ui.js';
import { pantallaLogin, pantallaCodigo, pantallaAlta, pantallaSinPermiso, botonSalir } from './acceso.js';
import { vistaEditorJornada } from './jornada.js';
import { vistaImportar } from './importar.js';
import { vistaLiga } from './liga.js';

const PESTANAS = [
  { id: 'jornadas', texto: 'Jornadas', icono: 'pencil', hash: 'admin' },
  { id: 'importar', texto: 'Importar', icono: 'clipboard-paste', hash: 'admin-importar' },
  { id: 'liga', texto: 'Liga', icono: 'user-cog', hash: 'admin-liga' },
];

/** Interpreta la subruta del panel. */
export function rutaAdmin(sub) {
  const j = /^jornada-(\d{1,2})$/.exec(sub ?? '');
  if (j) return { pestana: 'jornadas', jornada: Number(j[1]) };
  if (sub === 'importar' || sub === 'liga') return { pestana: sub };
  return { pestana: 'jornadas', jornada: null };
}

function marco(ctx, ruta, contenido, repintar) {
  return h('section', { class: 'vista vista-admin' },
    cabecera('Administración', `Temporada ${ctx.m.temporada.nombre}`, botonSalir(ctx, repintar)),
    h('nav', { class: 'pestanas pestanas-admin', 'aria-label': 'Panel' }, PESTANAS.map((p) => h('a', {
      href: `#${p.hash}`, 'aria-current': p.id === ruta.pestana ? 'page' : null,
    }, icono(p.icono, 'ic ic-s'), p.texto))),
    contenido);
}

/**
 * Pinta el panel en `destino` según el estado de la sesión.
 * @param {HTMLElement} destino
 * @param {ReturnType<import('./contexto.js').crearContexto>} ctx
 * @param {string|undefined} sub subruta tras "admin-"
 */
export async function pintarAdmin(destino, ctx, sub) {
  // Si el usuario ya ha navegado a otra ruta, se repinta la ruta actual (no un contenedor que ya no está en pantalla).
  const repintar = () => (destino.isConnected ? pintarAdmin(destino, ctx, sub) : window.dispatchEvent(new HashChangeEvent('hashchange')));
  const poner = (el) => destino.replaceChildren(el);
  try {
    if (!ctx.auth.sesion()) return poner(pantallaLogin(ctx, repintar, ctx.auth.tomarAviso()));
    if (ctx.auth.nivel() !== 'aal2') {
      const { verificados } = await ctx.auth.factores();
      return poner(verificados.length ? pantallaCodigo(ctx, verificados[0], repintar) : pantallaAlta(ctx, repintar));
    }
    if (!(await ctx.api.rpc('es_administrador'))) return poner(pantallaSinPermiso(ctx, repintar));
    if (!ctx.m) await ctx.cargar();
    const ruta = rutaAdmin(sub);
    const contenido = ruta.pestana === 'importar' ? vistaImportar(ctx)
      : ruta.pestana === 'liga' ? vistaLiga(ctx, repintar)
        : vistaEditorJornada(ctx, ruta.jornada, repintar);
    return poner(marco(ctx, ruta, contenido, repintar));
  } catch (e) {
    if (e?.name === 'SesionCaducadaError') return poner(pantallaLogin(ctx, repintar, ctx.auth.tomarAviso() ?? e.message));
    console.error(e);
    return poner(h('section', { class: 'vista' }, cabecera('Administración'), aviso('error', e?.message ?? 'No se ha podido cargar el panel.')));
  }
}
