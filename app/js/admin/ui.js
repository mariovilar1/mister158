/**
 * Piezas de interfaz del panel: diálogo de confirmación, campos, avisos y descargas.
 * @module admin/ui
 */
import { h, icono } from '../ui/dom.js';

/** Diálogo modal de confirmación. Devuelve true solo si se pulsa el botón de confirmar. */
export function confirmar({ titulo, texto, aceptar = 'Confirmar', peligro = false, extra = null }) {
  return new Promise((resolver) => {
    const dlg = h('dialog', { class: 'dialogo', 'aria-labelledby': 'dlg-titulo' });
    const cerrar = (valor) => { dlg.close(); dlg.remove(); resolver(valor); };
    dlg.append(
      h('h2', { id: 'dlg-titulo' }, titulo),
      texto ? h('p', null, texto) : null,
      extra,
      h('div', { class: 'dialogo-botones' },
        h('button', { type: 'button', class: 'boton boton-sec', onclick: () => cerrar(false) }, 'Cancelar'),
        h('button', { type: 'button', class: `boton ${peligro ? 'boton-peligro' : ''}`, 'data-confirmar': '', onclick: () => cerrar(true) }, aceptar)));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(false); });
    document.body.append(dlg);
    dlg.showModal();
  });
}

/** Campo con etiqueta visible. */
export function campo(etiqueta, control, ayuda) {
  return h('label', { class: 'campo' }, h('span', { class: 'campo-et' }, etiqueta), control, ayuda ? h('small', null, ayuda) : null);
}

/** Aviso en línea. tipo: 'ok' | 'error' | 'info'. */
export function aviso(tipo, ...contenido) {
  const ic = tipo === 'ok' ? 'circle-check' : tipo === 'error' ? 'circle-alert' : 'info';
  return h('div', { class: `aviso aviso-${tipo}`, role: tipo === 'error' ? 'alert' : 'status' }, icono(ic), h('div', null, ...contenido));
}

/** Ejecuta una acción con el botón deshabilitado y muestra el resultado o el error en `salida`. */
export async function ejecutar(boton, salida, accion, { ok } = {}) {
  boton.disabled = true;
  boton.setAttribute('aria-busy', 'true');
  salida.replaceChildren();
  try {
    const r = await accion();
    if (ok) salida.replaceChildren(aviso('ok', ok));
    return r;
  } catch (e) {
    if (e?.name === 'SesionCaducadaError') { location.hash = 'admin'; window.dispatchEvent(new HashChangeEvent('hashchange')); }
    salida.replaceChildren(aviso('error', e?.message ?? 'Error inesperado.'));
    return undefined;
  } finally {
    boton.disabled = false;
    boton.removeAttribute('aria-busy');
  }
}

/** Descarga un archivo generado en el navegador (sin servidor). */
export function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = h('a', { href: url, download: nombre, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
