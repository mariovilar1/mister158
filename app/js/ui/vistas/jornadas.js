import { h, icono, euros, vacio, chip, cabecera, enlaceParticipante } from '../dom.js';

const totalJornada = (j) => j.penalizaciones.reduce((t, p) => t + p.importeCent, 0);

export function vistaJornadas(m) {
  const siguiente = m.publicadas + 1;
  return h('section', { class: 'vista' },
    cabecera('Jornadas', `${m.publicadas} de ${m.temporada.jornadasTotal} jugadas`),
    h('ol', { class: 'jornadas-rejilla' }, m.jornadas.map((j) => {
      const pub = j.estado === 'publicada';
      return h('li', null, h('a', {
        href: `#jornada-${j.numero}`,
        class: `jornada-casilla ${pub ? 'hecha' : ''} ${j.numero === siguiente ? 'siguiente' : ''}`,
        'aria-label': pub ? `Jornada ${j.numero}, ${euros(totalJornada(j))}` : `Jornada ${j.numero}, pendiente`,
      },
      h('span', { class: 'jc-num' }, `J${j.numero}`),
      h('span', { class: 'jc-dato' }, pub ? euros(totalJornada(j)) : j.numero === siguiente ? 'Próxima' : '')));
    })));
}

function detallePublicada(m, j) {
  const pen = [...j.penalizaciones].sort((a, b) => b.importeCent - a.importeCent || m.nombre(a.participanteId).localeCompare(m.nombre(b.participanteId)));
  return h('div', { class: 'rejilla-2' },
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Penalizaciones'), chip(euros(totalJornada(j)), 'chip-lima')),
      h('ol', { class: 'podio-cola' }, pen.map((p) => h('li', null,
        enlaceParticipante(m, p.participanteId),
        h('span', { class: `importe ${p.importeCent >= 500 ? 'importe-max' : ''}` }, euros(p.importeCent)))))),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Puntos')),
      vacio({ icono: 'list-ordered', titulo: 'Puntos pendientes', fantasma: 4 })));
}

export function vistaJornada(m, numero) {
  const j = m.jornadas.find((x) => x.numero === numero);
  if (!j) return h('section', { class: 'vista' }, cabecera('Jornada no encontrada'), h('a', { class: 'boton', href: '#jornadas' }, 'Ver jornadas'));
  const total = m.temporada.jornadasTotal;
  const nav = h('nav', { class: 'paginador', 'aria-label': 'Otras jornadas' },
    numero > 1 ? h('a', { class: 'boton-icono', href: `#jornada-${numero - 1}`, 'aria-label': `Jornada ${numero - 1}` }, icono('chevron-left')) : h('span'),
    numero < total ? h('a', { class: 'boton-icono', href: `#jornada-${numero + 1}`, 'aria-label': `Jornada ${numero + 1}` }, icono('chevron-right')) : h('span'));
  const pub = j.estado === 'publicada';
  // Aviso solo si es real: con alguien desactivado no se publican jornadas nuevas (D8).
  const bloqueada = !pub && m.participantes.some((p) => p.activo === false);
  return h('section', { class: 'vista' },
    cabecera(`Jornada ${numero}`, pub ? null : 'Pendiente', nav),
    pub ? detallePublicada(m, j) : h('section', { class: 'tarjeta' },
      vacio({ icono: 'clock', titulo: numero === m.publicadas + 1 ? 'Próxima jornada' : 'Por jugar' }),
      bloqueada ? h('p', { class: 'aviso' }, icono('circle-alert'), 'Publicación en pausa: hay un participante desactivado.') : null));
}
