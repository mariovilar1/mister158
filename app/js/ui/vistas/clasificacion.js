import { h, icono, euros, vacio, chip, cabecera, avatar } from '../dom.js';

/** Pestañas accesibles (role=tablist) sin cambiar el hash. */
export function pestanas(id, opciones) {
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
  activar(0);
  return [h('div', { class: 'pestanas', role: 'tablist' }, botones), ...paneles];
}

export function tablaEconomica(m) {
  const max = m.eco.filas[0]?.penalizadoCent || 1;
  return h('ol', { class: 'ranking ranking-completo' }, m.eco.filas.map((f) => h('li', null,
    h('span', { class: 'pos' }, String(m.posEco.get(f.participanteId))),
    h('a', { class: 'ranking-persona', href: `#participante-${f.participanteId}` }, avatar(m.porId.get(f.participanteId), 's'), m.nombre(f.participanteId)),
    h('span', { class: 'barra-h', estilo: { '--p': `${(f.penalizadoCent / max) * 100}%` } }),
    h('span', { class: 'ranking-extra' }, `${f.jornadasPenalizado} ${f.jornadasPenalizado === 1 ? 'jornada' : 'jornadas'}`),
    h('span', { class: 'importe' }, euros(f.penalizadoCent)))));
}

export function vistaClasificacion(m) {
  return h('section', { class: 'vista' },
    cabecera('Clasificación', `Temporada ${m.temporada.nombre} · ${m.publicadas} de ${m.temporada.jornadasTotal} jornadas`),
    ...pestanas('clasif', [
      {
        texto: 'General', icono: 'trophy',
        contenido: () => h('div', { class: 'tarjeta tarjeta-destacada' },
          vacio({
            icono: 'trophy',
            titulo: 'Clasificación general por puntos',
            texto: 'Se calculará automáticamente en cuanto se incorporen los puntos de cada jornada. Las puntuaciones de J1–J15 aún no están disponibles y no se rellenan con ceros.',
            incluye: ['Posición y puntos acumulados', 'Diferencia de puntos con el líder', 'Cambio de posición respecto a la jornada anterior', 'Líder provisional (sin exención hasta el cierre)'],
            fantasma: 8,
          }),
          h('p', { class: 'nota' }, icono('info', 'ic ic-s'), 'Criterio de desempate en la general: ', chip('Pendiente de decidir (D2)', 'chip-aviso'), ' Con empate en cabeza al final no se asigna campeón.')),
      },
      {
        texto: 'Económica', icono: 'wallet',
        contenido: () => h('div', { class: 'tarjeta' },
          h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Penalizaciones acumuladas'), chip(`Total ${euros(m.eco.totales.penalizadoCent)}`, 'chip-lima')),
          tablaEconomica(m),
          h('p', { class: 'tarjeta-pie' }, 'Importes generados por las penalizaciones de las jornadas publicadas. No son pagos: se abonan al final de la temporada.')),
      },
    ]));
}
