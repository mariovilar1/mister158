import { h, icono, euros, vacio, chip, cabecera, avatar, listaJornadas } from '../dom.js';
import { formatearPuntos } from '../../dominio/index.js';
import { graficoPenalizacionesJornada } from '../graficos.js';

export function vistaParticipante(m, id) {
  const p = m.porId.get(id);
  if (!p) return h('section', { class: 'vista' }, cabecera('Participante no encontrado'), h('a', { class: 'boton', href: '#clasificacion' }, 'Ver la clasificación'));
  const eco = m.filaEco.get(id);
  const racha = m.rachas.get(id);
  const serie = m.evol.get(id);
  const pts = m.puntos.get(id);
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
        h('h1', null, p.nombre),
        p.activo === false ? h('p', null, chip('Desactivado', 'chip-aviso')) : null),
      h('nav', { class: 'paginador', 'aria-label': 'Otros participantes' }, enlaceVecino(vecino(i - 1), 'chevron-left', 'Anterior'), enlaceVecino(vecino(i + 1), 'chevron-right', 'Siguiente'))),
    h('div', { class: 'datos datos-4' },
      h('article', { class: 'dato' }, h('p', { class: 'dato-et' }, icono('receipt', 'ic ic-s'), 'Penalizado'), h('p', { class: 'dato-valor' }, euros(eco.penalizadoCent)), h('p', { class: 'dato-sub' }, `${pos}.º de ${total}`)),
      h('article', { class: 'dato' }, h('p', { class: 'dato-et' }, icono('calendar-days', 'ic ic-s'), 'Jornadas penalizadas'), h('p', { class: 'dato-valor' }, `${eco.jornadasPenalizado} de ${m.publicadas}`), h('p', { class: 'dato-sub' }, `Media ${euros(media)} por jornada`)),
      h('article', { class: 'dato' }, h('p', { class: 'dato-et' }, icono('zap', 'ic ic-s'), 'Racha sin penalización'), h('p', { class: 'dato-valor' }, `${racha.actual} actual`), h('p', { class: 'dato-sub' }, racha.maxima ? `Mejor: ${racha.maxima} (J${racha.desde}–J${racha.hasta})` : 'Mejor: 0')),
      h('article', { class: 'dato' }, h('p', { class: 'dato-et' }, icono('flame', 'ic ic-s'), 'Mayor penalización'), h('p', { class: 'dato-valor' }, peor.numero ? euros(peor.importeCent) : '—'), h('p', { class: 'dato-sub' }, peor.numero ? `J${peor.numero}` : 'Ninguna'))),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Jornada a jornada')),
      graficoPenalizacionesJornada({ serie, jornadasTotal: m.temporada.jornadasTotal, maxCent: m.regla.tramosCent[0], nombre: p.nombre })),
    h('div', { class: 'rejilla-2' },
      h('section', { class: 'tarjeta' },
        h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Puntos')),
        pts
          ? h('div', { class: 'puntos-resumen' },
            h('div', { class: 'puntos-max' },
              h('p', { class: 'dato-et' }, icono('trophy', 'ic ic-s'), 'Máxima'),
              h('p', { class: 'dato-valor' }, `${formatearPuntos(pts.maxCent)} pts`),
              h('p', { class: 'dato-sub' }, listaJornadas(pts.jornadasMax))),
            h('div', { class: 'puntos-media' },
              h('p', { class: 'dato-et' }, icono('trending-up', 'ic ic-s'), 'Media'),
              h('p', { class: 'dato-valor' }, `${formatearPuntos(pts.mediaCent)} pts`),
              h('p', { class: 'dato-sub' }, `${pts.jornadas} ${pts.jornadas === 1 ? 'jornada' : 'jornadas'}`)))
          : vacio({ icono: 'trending-up', titulo: 'Esperando los puntos' })),
      h('section', { class: 'tarjeta' },
        h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Penalizaciones')),
        h('ol', { class: 'lista-jornadas' }, serie.filter((x) => x.importeCent > 0).map((x) => h('li', null,
          h('a', { href: `#jornada-${x.numero}` }, `J${x.numero}`),
          h('span', { class: `importe ${x.importeCent >= 500 ? 'importe-max' : ''}` }, euros(x.importeCent)),
          h('span', { class: 'tenue' }, euros(x.acumuladoCent))))))));
}
