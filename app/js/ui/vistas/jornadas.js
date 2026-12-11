import { h, icono, euros, vacio, chip, cabecera, enlaceParticipante } from '../dom.js';

const totalJornada = (j) => j.penalizaciones.reduce((t, p) => t + p.importeCent, 0);

export function vistaJornadas(m) {
  const siguiente = m.publicadas + 1;
  return h('section', { class: 'vista' },
    cabecera('Jornadas', `${m.publicadas} publicadas · ${m.temporada.jornadasTotal - m.publicadas} pendientes`),
    h('div', { class: 'leyenda' },
      h('span', null, h('i', { class: 'punto punto-hecha' }), 'Publicada'),
      h('span', null, h('i', { class: 'punto punto-siguiente' }), 'Próxima'),
      h('span', null, h('i', { class: 'punto' }), 'Pendiente')),
    h('ol', { class: 'jornadas-rejilla' }, m.jornadas.map((j) => {
      const pub = j.estado === 'publicada';
      const t = pub ? totalJornada(j) : null;
      return h('li', null, h('a', {
        href: `#jornada-${j.numero}`,
        class: `jornada-casilla ${pub ? 'hecha' : ''} ${j.numero === siguiente ? 'siguiente' : ''}`,
        'aria-label': pub ? `Jornada ${j.numero}, publicada, ${euros(t)}` : `Jornada ${j.numero}, pendiente`,
      },
      h('span', { class: 'jc-num' }, `J${j.numero}`),
      h('span', { class: 'jc-dato' }, pub ? euros(t) : j.numero === siguiente ? 'Próxima' : '—'),
      pub && t !== m.maxJornadaCent ? h('span', { class: 'jc-marca', title: 'Reparto con redondeo' }, '*') : null));
    })),
    h('p', { class: 'nota' }, '* Jornada con empate y redondeo hacia abajo a 0,05 €: reparte menos de 14,00 €.'));
}

function detallePublicada(m, j) {
  const pen = [...j.penalizaciones].sort((a, b) => b.importeCent - a.importeCent || m.nombre(a.participanteId).localeCompare(m.nombre(b.participanteId)));
  const total = totalJornada(j);
  const penalizados = new Set(pen.map((p) => p.participanteId));
  const libres = m.plantilla.filter((id) => !penalizados.has(id)).sort((a, b) => m.nombre(a).localeCompare(m.nombre(b)));
  return [
    h('div', { class: 'rejilla-2' },
      h('section', { class: 'tarjeta' },
        h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Penalizaciones'), chip(`Total ${euros(total)}`, 'chip-lima')),
        h('ol', { class: 'podio-cola' }, pen.map((p) => h('li', null,
          enlaceParticipante(m, p.participanteId),
          h('span', { class: `importe ${p.importeCent >= 500 ? 'importe-max' : ''}` }, euros(p.importeCent))))),
        total < m.maxJornadaCent ? h('p', { class: 'nota' }, icono('info', 'ic ic-s'),
          `Reparto con empate redondeado hacia abajo a 0,05 €: se pierden ${euros(m.maxJornadaCent - total)}.`) : null,
        h('p', { class: 'tarjeta-pie' }, 'Sin penalización: ', libres.map((id) => m.nombre(id)).join(', '), '.')),
      h('section', { class: 'tarjeta' },
        h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Puntuaciones'), chip('No disponibles', 'chip-neutro')),
        vacio({
          icono: 'list-ordered',
          titulo: 'Puntos de la jornada pendientes',
          texto: 'Las penalizaciones históricas se conservan tal como se publicaron. Cuando se añadan los puntos, aparecerán aquí sin alterar estos importes.',
          incluye: ['Puntos de los 12 participantes', 'Posición en la jornada', 'Ganador de la jornada'],
          fantasma: 6,
        }))),
  ];
}

function detallePendiente(m, j) {
  const bloqueo = m.participantes.some((p) => p.activo === false);
  return [h('section', { class: 'tarjeta tarjeta-destacada' },
    vacio({
      icono: 'clock',
      titulo: `J${j.numero} pendiente de publicar`,
      texto: 'Al introducir los puntos de los 12 participantes, la aplicación calcula las penalizaciones y resuelve los empates automáticamente. El administrador revisa el resultado antes de publicarlo.',
      incluye: ['Último 5 €, penúltimo 4 €, antepenúltimo 3 €, cuarto por la cola 2 €', 'Empates: se suman las posiciones ocupadas y se reparte a partes iguales', 'Redondeo hacia abajo a múltiplos de 0,05 €'],
    }),
    bloqueo ? h('p', { class: 'aviso' }, icono('circle-alert'), 'Hay un participante desactivado: no se publican jornadas nuevas hasta decidir la regla (D8).') : null)];
}

export function vistaJornada(m, numero) {
  const j = m.jornadas.find((x) => x.numero === numero);
  if (!j) return h('section', { class: 'vista' }, cabecera('Jornada no encontrada'), h('a', { class: 'boton', href: '#jornadas' }, 'Ver todas las jornadas'));
  const total = m.temporada.jornadasTotal;
  const nav = h('nav', { class: 'paginador', 'aria-label': 'Otras jornadas' },
    numero > 1 ? h('a', { class: 'boton-icono', href: `#jornada-${numero - 1}`, 'aria-label': `Jornada ${numero - 1}` }, icono('chevron-left')) : h('span'),
    h('a', { class: 'boton boton-sec', href: '#jornadas' }, 'Todas'),
    numero < total ? h('a', { class: 'boton-icono', href: `#jornada-${numero + 1}`, 'aria-label': `Jornada ${numero + 1}` }, icono('chevron-right')) : h('span'));
  const pub = j.estado === 'publicada';
  return h('section', { class: 'vista' },
    cabecera(`Jornada ${numero}`, pub ? (j.origen === 'historico' ? 'Publicada · histórico conservado' : 'Publicada') : 'Pendiente', nav),
    ...(pub ? detallePublicada(m, j) : detallePendiente(m, j)));
}
