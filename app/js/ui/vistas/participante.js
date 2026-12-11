import { h, icono, euros, vacio, chip, cabecera, avatar } from '../dom.js';
import { graficoPenalizacionesJornada } from '../graficos.js';

export function vistaParticipante(m, id) {
  const p = m.porId.get(id);
  if (!p) return h('section', { class: 'vista' }, cabecera('Participante no encontrado'), h('a', { class: 'boton', href: '#clasificacion' }, 'Ver la clasificación'));
  const eco = m.filaEco.get(id);
  const racha = m.rachas.get(id);
  const serie = m.evol.get(id);
  const peor = serie.reduce((a, x) => (x.importeCent > a.importeCent ? x : a), { importeCent: 0, numero: null });
  const media = m.publicadas ? Math.floor(eco.penalizadoCent / m.publicadas) : 0;
  const total = m.plantilla.length;
  const pos = m.posEco.get(id);
  const ordenIds = m.eco.filas.map((f) => f.participanteId);
  const i = ordenIds.indexOf(id);
  const vecino = (k) => (k >= 0 && k < ordenIds.length ? ordenIds[k] : null);
  const enlaceVecino = (vid, ic, et) => (vid ? h('a', { class: 'boton-icono', href: `#participante-${vid}`, 'aria-label': `${et}: ${m.nombre(vid)}` }, icono(ic)) : h('span'));
  return h('section', { class: 'vista' },
    h('header', { class: 'ficha' },
      avatar(p, 'xl'),
      h('div', { class: 'ficha-texto' },
        h('p', { class: 'hero-pre' }, `Temporada ${m.temporada.nombre}`),
        h('h1', null, p.nombre),
        h('p', null, chip(`${pos}.º en la económica`, 'chip-lima'), ' ', p.activo === false ? chip('Desactivado', 'chip-aviso') : chip('Activo', 'chip-neutro'))),
      h('nav', { class: 'paginador', 'aria-label': 'Otros participantes' }, enlaceVecino(vecino(i - 1), 'chevron-left', 'Anterior'), enlaceVecino(vecino(i + 1), 'chevron-right', 'Siguiente'))),
    h('div', { class: 'datos datos-4' },
      h('article', { class: 'dato' }, h('p', { class: 'dato-et' }, icono('receipt', 'ic ic-s'), 'Penalizado'), h('p', { class: 'dato-valor' }, euros(eco.penalizadoCent)), h('p', { class: 'dato-sub' }, `${pos}.º de ${total}`)),
      h('article', { class: 'dato' }, h('p', { class: 'dato-et' }, icono('calendar-days', 'ic ic-s'), 'Jornadas penalizadas'), h('p', { class: 'dato-valor' }, `${eco.jornadasPenalizado} de ${m.publicadas}`), h('p', { class: 'dato-sub' }, `Media ${euros(media)} por jornada`)),
      h('article', { class: 'dato' }, h('p', { class: 'dato-et' }, icono('zap', 'ic ic-s'), 'Racha sin penalización'), h('p', { class: 'dato-valor' }, `${racha.actual} actual`), h('p', { class: 'dato-sub' }, racha.maxima ? `Mejor: ${racha.maxima} (J${racha.desde}–J${racha.hasta})` : 'Mejor: 0')),
      h('article', { class: 'dato' }, h('p', { class: 'dato-et' }, icono('flame', 'ic ic-s'), 'Mayor penalización'), h('p', { class: 'dato-valor' }, peor.numero ? euros(peor.importeCent) : '—'), h('p', { class: 'dato-sub' }, peor.numero ? `J${peor.numero}` : 'Ninguna'))),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Penalización por jornada'), chip(`Acumulado ${euros(eco.penalizadoCent)}`, 'chip-lima')),
      graficoPenalizacionesJornada({ serie, jornadasTotal: m.temporada.jornadasTotal, maxCent: m.regla.tramosCent[0], nombre: p.nombre })),
    h('div', { class: 'rejilla-2' },
      h('section', { class: 'tarjeta' },
        h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Rendimiento deportivo'), chip('Pendiente de puntos', 'chip-neutro')),
        vacio({
          icono: 'trending-up',
          titulo: 'Evolución de puntos y posiciones',
          texto: 'Aparecerá cuando se incorporen las puntuaciones. No se muestran ceros ni estimaciones.',
          incluye: ['Evolución de puntos y posición jornada a jornada', 'Media de puntos por jornada', 'Mejor y peor jornada', 'Jornadas ganadas'],
          fantasma: 4,
        })),
      h('section', { class: 'tarjeta' },
        h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Detalle de penalizaciones')),
        h('ol', { class: 'lista-jornadas' }, serie.filter((x) => x.importeCent > 0).map((x) => h('li', null,
          h('a', { href: `#jornada-${x.numero}` }, `J${x.numero}`),
          h('span', { class: `importe ${x.importeCent >= 500 ? 'importe-max' : ''}` }, euros(x.importeCent)),
          h('span', { class: 'tenue' }, `acumulado ${euros(x.acumuladoCent)}`)))),
        h('p', { class: 'tarjeta-pie' }, 'El campeón final queda exento de sus penalizaciones; el líder provisional no.'))));
}
