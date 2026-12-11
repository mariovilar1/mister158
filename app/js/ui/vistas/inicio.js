import { h, icono, euros, vacio, enlaceParticipante, avatar, rankingPuntos, avisoProvisional } from '../dom.js';

/** Tira de 38 casillas: una por jornada (publicada, siguiente o pendiente). */
export function tiraTemporada(m) {
  return h('ol', { class: 'tira', 'aria-label': `${m.publicadas} de ${m.temporada.jornadasTotal} jornadas jugadas` },
    m.jornadas.map((j) => h('li', {
      class: j.estado === 'publicada' ? 'hecha' : j.estado === 'parcial' ? 'parcial' : j.numero === m.publicadas + 1 ? 'siguiente' : '',
      title: j.estado === 'parcial' ? `J${j.numero} · Parcial` : `J${j.numero}`,
    })));
}

function hero(m) {
  const total = m.temporada.jornadasTotal;
  return h('section', { class: 'hero' },
    h('div', { class: 'hero-fondo', 'aria-hidden': 'true' }, '158'),
    h('div', { class: 'hero-cuerpo' },
      h('p', { class: 'hero-pre' }, `Temporada ${m.temporada.nombre}`),
      h('h1', { class: 'hero-titulo' }, 'MISTER ', h('span', null, '158')),
      h('div', { class: 'hero-progreso' },
        h('div', null,
          h('span', { class: 'hero-num' }, String(m.publicadas)),
          h('span', { class: 'hero-de' }, ` / ${total}`),
          h('p', { class: 'hero-et' }, 'Jornadas')),
        h('div', { class: 'hero-bote' },
          h('span', { class: 'hero-importe' }, euros(m.eco.totales.penalizadoCent)),
          h('p', { class: 'hero-et' }, 'Bote'))),
      tiraTemporada(m)));
}

function ultimaJornada(m) {
  const j = m.ultima;
  if (!j) return null;
  const pen = [...j.penalizaciones].sort((a, b) => b.importeCent - a.importeCent);
  return h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' },
      h('h2', null, `Jornada ${j.numero}`),
      h('a', { class: 'mas', href: `#jornada-${j.numero}` }, 'Ver', icono('chevron-right', 'ic ic-s'))),
    h('ol', { class: 'podio-cola' }, pen.map((p) => h('li', null,
      enlaceParticipante(m, p.participanteId),
      h('span', { class: `importe ${p.importeCent >= 500 ? 'importe-max' : ''}` }, euros(p.importeCent))))));
}

/** Top 5 por puntos cuando existan; si no, estado vacío compacto. */
function clasificacionDeportiva(m) {
  const cab = h('div', { class: 'tarjeta-cab' },
    h('h2', null, 'Clasificación'),
    m.hayPuntos ? h('a', { class: 'mas', href: '#clasificacion' }, 'Ver', icono('chevron-right', 'ic ic-s')) : null);
  if (!m.hayPuntos) return h('section', { class: 'tarjeta' }, cab, vacio({ icono: 'trophy', titulo: 'Esperando los puntos' }));
  return h('section', { class: 'tarjeta tarjeta-destacada' }, cab, avisoProvisional(m), rankingPuntos(m, 5));
}

function economicaResumida(m) {
  const filas = m.eco.filas.slice(0, 5);
  const max = m.eco.filas[0]?.penalizadoCent || 1;
  return h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' },
      h('h2', null, 'Penalizaciones'),
      h('a', { class: 'mas', href: '#clasificacion-economica' }, 'Ver los 12', icono('chevron-right', 'ic ic-s'))),
    h('ol', { class: 'ranking' }, filas.map((f) => h('li', null,
      h('span', { class: 'pos' }, String(m.posEco.get(f.participanteId))),
      h('a', { class: 'ranking-persona', href: `#participante-${f.participanteId}` }, avatar(m.porId.get(f.participanteId), 's'), m.nombre(f.participanteId)),
      h('span', { class: 'barra-h', estilo: { '--p': `${(f.penalizadoCent / max) * 100}%` } }),
      h('span', { class: 'importe' }, euros(f.penalizadoCent))))));
}

export function vistaInicio(m) {
  return h('section', { class: 'vista vista-inicio' },
    hero(m),
    h('div', { class: 'rejilla-2' }, clasificacionDeportiva(m), ultimaJornada(m)),
    economicaResumida(m));
}
