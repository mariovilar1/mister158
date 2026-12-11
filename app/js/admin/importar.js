/**
 * Importación masiva de puntos (pegar desde Excel o CSV), con vista previa y sin sobrescribir el histórico.
 * @module admin/importar
 */
import { h, icono, euros } from '../ui/dom.js';
import { aviso, confirmar, ejecutar } from './ui.js';
import { analizarPuntosPegados, planificarImportacion, calcularPenalizaciones } from '../dominio/index.js';
import { argumentosPublicarJornada, argumentosPuntosHistoricos } from '../datos/mapeo.js';

const ACCION = {
  'puntos-historicos': 'Añadir puntos (histórica)',
  publicar: 'Publicar',
  reeditar: 'Modificar publicada',
  error: 'No se puede guardar',
};

function plantillaEjemplo(m) {
  const nombres = [...m.participantes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((p) => p.nombre);
  return `Jornada\t${nombres.join('\t')}`;
}

export function vistaImportar(ctx) {
  const m = ctx.m;
  const texto = h('textarea', {
    class: 'entrada area-pegado', rows: '8', spellcheck: 'false', 'aria-label': 'Datos pegados',
    placeholder: `${plantillaEjemplo(m)}\nJ1\t52\t38,5\t…`,
  });
  const vista = h('div', { class: 'col-gap', 'aria-live': 'polite' });
  const salida = h('div', { 'aria-live': 'polite' });
  const analizar = h('button', { type: 'button', class: 'boton boton-sec' }, icono('list-ordered', 'ic ic-s'), 'Revisar');
  const copiar = h('button', {
    type: 'button', class: 'boton boton-sec',
    onclick: async () => {
      try { await navigator.clipboard.writeText(plantillaEjemplo(m)); salida.replaceChildren(aviso('ok', 'Cabecera copiada: pégala en la primera fila de Excel.')); } catch { texto.value = `${plantillaEjemplo(m)}\n`; }
    },
  }, icono('clipboard-paste', 'ic ic-s'), 'Copiar cabecera');

  analizar.addEventListener('click', () => {
    salida.replaceChildren();
    const { jornadas, errores } = analizarPuntosPegados(texto.value, m.participantes, m.temporada.jornadasTotal);
    const plan = planificarImportacion(jornadas, m.jornadas, m.plantilla, m.regla, { desactivados: m.desactivados });
    const validos = plan.filter((p) => p.accion !== 'error');
    const guardar = h('button', { type: 'button', class: 'boton', disabled: validos.length === 0 }, icono('check', 'ic ic-s'),
      `Guardar ${validos.length} ${validos.length === 1 ? 'jornada' : 'jornadas'}`);
    guardar.addEventListener('click', async () => {
      const sobrescribe = validos.filter((p) => p.sobrescribe).map((p) => `J${p.numero}`);
      const ok = await confirmar({
        titulo: `Guardar ${validos.length} ${validos.length === 1 ? 'jornada' : 'jornadas'}`,
        texto: sobrescribe.length
          ? `Ya tienen resultados y se sustituirán: ${sobrescribe.join(', ')}. Las penalizaciones históricas no cambian.`
          : 'Las penalizaciones históricas no cambian.',
        aceptar: 'Guardar', peligro: sobrescribe.length > 0,
      });
      if (!ok) return;
      await ejecutar(guardar, salida, async () => {
        let hechas = 0;
        try {
          for (const p of validos) {
            if (p.accion === 'puntos-historicos') await ctx.api.rpc('anadir_puntos_historicos', argumentosPuntosHistoricos(p.jornada));
            else await ctx.api.rpc('publicar_jornada', argumentosPublicarJornada(p.jornada, calcularPenalizaciones(p.jornada.puntuaciones, m.plantilla, m.regla).penalizaciones));
            hechas += 1;
          }
        } finally {
          if (hechas) await ctx.trasGuardar();
        }
        vista.replaceChildren();
        texto.value = '';
        return hechas;
      }, { ok: `${validos.length} ${validos.length === 1 ? 'jornada guardada' : 'jornadas guardadas'}.` });
    });

    vista.replaceChildren(...[
      errores.length ? aviso('error', h('p', null, h('b', null, 'Revisa estos datos:')), h('ul', null, errores.map((e) => h('li', null, e)))) : null,
      plan.length ? h('div', { class: 'scroll' }, h('table', { class: 'tabla' },
        h('thead', null, h('tr', null, ['Jornada', 'Acción', 'Penalizaciones', 'Avisos'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', null, plan.map((p) => h('tr', { class: p.accion === 'error' ? 'fila-error' : '' },
          h('th', { scope: 'row' }, `J${p.numero}`),
          h('td', null, ACCION[p.accion]),
          h('td', { class: 'num' }, p.jornada ? euros(p.jornada.penalizaciones.reduce((a, x) => a + x.importeCent, 0)) : '—'),
          h('td', null, p.error ?? (p.discrepancias.length
            ? h('span', { class: 'discrepa' }, `No cuadra con el histórico (${p.discrepancias.map((d) => `${m.nombre(d.participanteId)} ${euros(d.esperadoCent)} → ${euros(d.calculadoCent)}`).join('; ')}). Se conserva el histórico.`)
            : p.sobrescribe ? 'Sustituye los resultados guardados' : '')))))))
        : null,
      plan.length ? guardar : null].filter(Boolean));
  });

  return h('div', { class: 'col-gap' },
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Importar puntos')),
      h('p', { class: 'tenue' }, 'Copia la tabla desde Excel (una fila por jornada y una columna por participante, o al revés) y pégala aquí. También vale un CSV.'),
      texto,
      h('div', { class: 'fila-botones' }, analizar, copiar),
      salida),
    vista);
}
