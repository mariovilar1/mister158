import { h, icono, euros, vacio, chip, cabecera, enlaceParticipante, avatar, puntos } from '../dom.js';

const totalJornada = (j) => j.penalizaciones.reduce((t, p) => t + p.importeCent, 0);

/** Ganadores de una jornada (posición 1; puede haber empate) o null si aún no hay puntos. */
function ganadores(m, numero) {
  const c = m.porJornada.get(numero);
  return c ? c.filas.filter((f) => f.posicion === 1).map((f) => f.participanteId) : null;
}

export function vistaJornadas(m) {
  const siguiente = m.publicadas + 1;
  return h('section', { class: 'vista' },
    cabecera('Jornadas', `${m.publicadas} de ${m.temporada.jornadasTotal} jugadas`),
    h('ol', { class: 'jornadas-rejilla' }, m.jornadas.map((j) => {
      const pub = j.estado === 'publicada';
      const parcial = j.estado === 'parcial'; // D13: sin ganador ni penalizaciones hasta finalizar
      const gan = pub ? ganadores(m, j.numero) : null;
      const textoGan = gan ? (gan.length === 1 ? m.nombre(gan[0]) : 'Empate') : null;
      return h('li', null, h('a', {
        href: `#jornada-${j.numero}`,
        class: `jornada-casilla ${pub ? 'hecha' : ''} ${parcial ? 'parcial' : ''} ${!pub && !parcial && j.numero === siguiente ? 'siguiente' : ''}`,
        'aria-label': `Jornada ${j.numero}, ${pub ? (textoGan ? `ganador: ${gan.map((id) => m.nombre(id)).join(', ')}` : 'jugada') : parcial ? 'parcial, puntos provisionales' : j.numero === siguiente ? 'próxima' : 'pendiente'}`,
      },
      h('span', { class: 'jc-num' }, `J${j.numero}`),
      gan ? h('span', { class: 'jc-dato' }, icono('trophy', 'ic ic-xs'), textoGan)
        : parcial ? h('span', { class: 'jc-dato' }, chip('Parcial', 'chip-parcial'))
          : j.numero === siguiente ? h('span', { class: 'jc-dato' }, 'Próxima') : null));
    })));
}

function puntosJornada(m, j) {
  const c = m.porJornada.get(j.numero);
  if (!c) return vacio({ icono: 'list-ordered', titulo: 'Puntos pendientes' });
  return h('ol', { class: 'ranking ranking-puntos' }, c.filas.map((f) => h('li', null,
    h('span', { class: 'pos' }, String(f.posicion)),
    h('a', { class: 'ranking-persona', href: `#participante-${f.participanteId}` }, avatar(m.porId.get(f.participanteId), 's'), m.nombre(f.participanteId),
      f.saldoNegativo ? h('span', { class: 'chip chip-pen chip-sn', title: 'Saldo negativo: no puntúa' }, 'SN') : null),
    h('span', { class: 'ranking-extra' }),
    h('span', { class: 'importe' }, puntos(f.puntos)))));
}

function detallePublicada(m, j) {
  const pen = [...j.penalizaciones].sort((a, b) => b.importeCent - a.importeCent || m.nombre(a.participanteId).localeCompare(m.nombre(b.participanteId)));
  const tarjetaPuntos = h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Puntos')),
    puntosJornada(m, j));
  const tarjetaPen = h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Penalizaciones'), chip(euros(totalJornada(j)), 'chip-pen')),
    h('ol', { class: 'podio-cola' }, pen.map((p) => h('li', null,
      enlaceParticipante(m, p.participanteId),
      h('span', { class: `importe ${p.importeCent >= 500 ? 'importe-max' : ''}` }, euros(p.importeCent))))));
  // Con puntos, el resultado deportivo va primero.
  return h('div', { class: 'rejilla-2' }, ...(m.porJornada.has(j.numero) ? [tarjetaPuntos, tarjetaPen] : [tarjetaPen, tarjetaPuntos]));
}

export function vistaJornada(m, numero) {
  const j = m.jornadas.find((x) => x.numero === numero);
  if (!j) return h('section', { class: 'vista' }, cabecera('Jornada no encontrada'), h('a', { class: 'boton', href: '#jornadas' }, 'Ver jornadas'));
  const total = m.temporada.jornadasTotal;
  const nav = h('nav', { class: 'paginador', 'aria-label': 'Otras jornadas' },
    numero > 1 ? h('a', { class: 'boton-icono', href: `#jornada-${numero - 1}`, 'aria-label': `Jornada ${numero - 1}` }, icono('chevron-left')) : h('span'),
    numero < total ? h('a', { class: 'boton-icono', href: `#jornada-${numero + 1}`, 'aria-label': `Jornada ${numero + 1}` }, icono('chevron-right')) : h('span'));
  const pub = j.estado === 'publicada';
  if (j.estado === 'parcial') {
    return h('section', { class: 'vista' },
      cabecera(`Jornada ${numero}`, null, nav),
      h('section', { class: 'tarjeta' },
        h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Puntos'), chip('Parcial', 'chip-parcial')),
        h('p', { class: 'aviso aviso-parcial', role: 'note' }, icono('hourglass', 'ic ic-s'),
          h('span', null, 'Puntuaciones provisionales. Sin penalizaciones hasta que finalice la jornada.')),
        puntosJornada(m, j)));
  }
  // Aviso solo si es real: con alguien desactivado no se publican jornadas nuevas (D8).
  const bloqueada = !pub && m.participantes.some((p) => p.activo === false);
  return h('section', { class: 'vista' },
    cabecera(`Jornada ${numero}`, pub ? null : 'Pendiente', nav),
    pub ? detallePublicada(m, j) : h('section', { class: 'tarjeta' },
      vacio({ icono: 'clock', titulo: numero === m.publicadas + 1 ? 'Próxima jornada' : 'Por jugar' }),
      bloqueada ? h('p', { class: 'aviso' }, icono('circle-alert'), 'Publicación en pausa: hay un participante desactivado.') : null));
}
