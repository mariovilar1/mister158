import { h, icono, euros, vacio, chip, enlaceParticipante, avatar } from '../dom.js';

/** Tira de 38 casillas: una por jornada (publicada, siguiente o pendiente). */
export function tiraTemporada(m) {
  return h('ol', { class: 'tira', 'aria-label': `${m.publicadas} de ${m.temporada.jornadasTotal} jornadas jugadas` },
    m.jornadas.map((j) => h('li', {
      class: j.estado === 'publicada' ? 'hecha' : j.numero === m.publicadas + 1 ? 'siguiente' : '',
      title: `J${j.numero}`,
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
          h('p', { class: 'hero-et' }, 'jornadas')),
        m.publicadas < total ? h('p', { class: 'hero-datos' }, 'Próxima ', h('b', null, `J${m.publicadas + 1}`)) : null),
      tiraTemporada(m)));
}

/** Bote: solo cifras con significado hoy. Las previsiones del campeón aparecen cuando hay líder único. */
function bote(m) {
  const p = m.prev;
  const cerrada = m.temporada.estado === 'cerrada';
  return h('section', { class: 'kpis', 'aria-label': 'Bote' },
    h('article', { class: 'kpi kpi-principal' },
      h('p', { class: 'kpi-et' }, icono('receipt', 'ic ic-s'), 'Bote acumulado'),
      h('p', { class: 'kpi-valor' }, euros(p.penalizadoRealCent)),
      p.recaudadoCent === 0
        ? h('p', { class: 'kpi-nota' }, chip('Sin cobrar', 'chip-aviso'), ' Se paga al final de la temporada')
        : h('p', { class: 'kpi-nota' }, `Cobrado: ${euros(p.recaudadoCent)}`)),
    cerrada ? null : h('article', { class: 'kpi' },
      h('p', { class: 'kpi-et' }, icono('trending-up', 'ic ic-s'), 'Bote máximo a final de temporada'),
      h('p', { class: 'kpi-valor kpi-valor-sec' }, euros(p.boteBrutoMaxTeoricoCent)),
      p.previsionNetaCenaCent !== null
        ? h('p', { class: 'kpi-nota' }, `Para la cena, descontando al líder: ${euros(p.previsionNetaCenaCent)}`)
        : null));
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

function clasificacionDeportiva(m) {
  if (m.hayPuntos) return null; // la implementación definitiva muestra aquí la tabla por puntos
  return h('section', { class: 'tarjeta tarjeta-destacada' },
    h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Clasificación')),
    vacio({ icono: 'trophy', titulo: 'Esperando los puntos', fantasma: 4 }));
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
    bote(m),
    h('div', { class: 'rejilla-2' }, clasificacionDeportiva(m), ultimaJornada(m)),
    economicaResumida(m));
}
