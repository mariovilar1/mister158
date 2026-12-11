import { h, icono, euros, vacio, cabecera, avatar, rankingPuntos, avisoProvisional } from '../dom.js';

/** Pestañas accesibles (role=tablist) sin cambiar el hash. */
export function pestanas(id, opciones, inicial = 0) {
  const botones = [];
  const paneles = [];
  const activar = (i) => {
    botones.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    paneles.forEach((p, k) => { p.hidden = k !== i; });
  };
  opciones.forEach((o, i) => {
    botones.push(h('button', {
      type: 'button', role: 'tab', id: `${id}-tab-${i}`, 'aria-controls': `${id}-panel-${i}`,
      onclick: () => activar(i),
      onkeydown: (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const n = (i + (e.key === 'ArrowRight' ? 1 : opciones.length - 1)) % opciones.length;
        activar(n);
        botones[n].focus();
      },
    }, icono(o.icono, 'ic ic-s'), o.texto));
    paneles.push(h('div', { role: 'tabpanel', id: `${id}-panel-${i}`, 'aria-labelledby': `${id}-tab-${i}`, class: 'panel' }, o.contenido()));
  });
  activar(inicial);
  return [h('div', { class: 'pestanas', role: 'tablist' }, botones), ...paneles];
}

function rankingEconomico(m) {
  const max = m.eco.filas[0]?.penalizadoCent || 1;
  return h('ol', { class: 'ranking ranking-completo' }, m.eco.filas.map((f) => h('li', null,
    h('span', { class: 'pos' }, String(m.posEco.get(f.participanteId))),
    h('a', { class: 'ranking-persona', href: `#participante-${f.participanteId}` }, avatar(m.porId.get(f.participanteId), 's'), m.nombre(f.participanteId)),
    h('span', { class: 'barra-h', estilo: { '--p': `${(f.penalizadoCent / max) * 100}%` } }),
    h('span', { class: 'ranking-extra' }, `${f.jornadasPenalizado} ${f.jornadasPenalizado === 1 ? 'jornada' : 'jornadas'}`),
    h('span', { class: 'importe' }, euros(f.penalizadoCent)))));
}

/** Cuentas por participante: solo cuando significan algo (temporada cerrada o pagos registrados). */
function cuentas(m) {
  const cerrada = m.temporada.estado === 'cerrada';
  if (!cerrada && m.eco.totales.pagadoCent === 0) return null;
  const cols = cerrada ? ['Penalizado', 'Exención', 'A pagar', 'Pagado', 'Pendiente'] : ['Penalizado', 'Pagado'];
  const celdas = (f) => (cerrada
    ? [f.penalizadoCent, f.exentoCent, f.exigibleCent, f.pagadoCent, f.pendienteCent]
    : [f.penalizadoCent, f.pagadoCent]).map((c) => h('td', { class: 'num' }, euros(c)));
  return h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Pagos')),
    h('div', { class: 'scroll' }, h('table', { class: 'tabla' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Participante'), cols.map((t) => h('th', { scope: 'col', class: 'num' }, t)))),
      h('tbody', null, m.eco.filas.map((f) => h('tr', null, h('th', { scope: 'row' }, m.nombre(f.participanteId)), celdas(f)))))));
}

/** Pestaña inicial: Puntos en cuanto existan; mientras tanto, Penalizaciones. */
export function vistaClasificacion(m, inicial = m.hayPuntos ? 0 : 1) {
  return h('section', { class: 'vista' },
    cabecera('Clasificación', `Jornada ${m.publicadas} de ${m.temporada.jornadasTotal}`),
    ...pestanas('clasif', [
      {
        texto: 'Puntos', icono: 'trophy',
        contenido: () => (m.hayPuntos
          ? h('div', { class: 'tarjeta tarjeta-destacada' }, avisoProvisional(m), rankingPuntos(m))
          : h('div', { class: 'tarjeta' }, vacio({ icono: 'trophy', titulo: 'Esperando los puntos' }))),
      },
      {
        texto: 'Penalizaciones', icono: 'wallet',
        contenido: () => h('div', { class: 'col-gap' },
          h('div', { class: 'tarjeta' },
            h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Bote acumulado'), h('span', { class: 'importe importe-grande' }, euros(m.eco.totales.penalizadoCent))),
            rankingEconomico(m)),
          cuentas(m)),
      },
    ], inicial));
}
