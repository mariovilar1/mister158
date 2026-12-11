import { h, icono, euros, vacio, chip, enlaceParticipante, avatar } from '../dom.js';

/** Tira de 38 casillas: una por jornada (publicada, siguiente o pendiente). */
export function tiraTemporada(m) {
  return h('ol', { class: 'tira', 'aria-label': `${m.publicadas} de ${m.temporada.jornadasTotal} jornadas publicadas` },
    m.jornadas.map((j) => h('li', {
      class: j.estado === 'publicada' ? 'hecha' : j.numero === m.publicadas + 1 ? 'siguiente' : '',
      title: `J${j.numero}`,
    })));
}

function hero(m) {
  const restantes = m.temporada.jornadasTotal - m.publicadas;
  const pct = Math.round((m.publicadas / m.temporada.jornadasTotal) * 100);
  return h('section', { class: 'hero' },
    h('div', { class: 'hero-fondo', 'aria-hidden': 'true' }, '158'),
    h('div', { class: 'hero-cuerpo' },
      h('p', { class: 'hero-pre' }, 'Liga Mister Fantasy · Temporada ', m.temporada.nombre),
      h('h1', { class: 'hero-titulo' }, 'MISTER ', h('span', null, '158')),
      h('div', { class: 'hero-progreso' },
        h('div', null,
          h('span', { class: 'hero-num' }, String(m.publicadas)),
          h('span', { class: 'hero-de' }, ` / ${m.temporada.jornadasTotal}`),
          h('p', { class: 'hero-et' }, 'jornadas publicadas')),
        h('div', { class: 'hero-datos' },
          h('p', null, h('b', null, `${pct} %`), ' de la temporada'),
          h('p', null, h('b', null, String(restantes)), ' jornadas por jugar'),
          h('p', null, 'Próxima: ', h('b', null, `J${m.publicadas + 1}`)))),
      tiraTemporada(m)));
}

function kpis(m) {
  return h('section', { class: 'kpis', 'aria-label': 'Bote' },
    h('article', { class: 'kpi kpi-principal' },
      h('p', { class: 'kpi-et' }, icono('receipt', 'ic ic-s'), 'Penalizaciones acumuladas'),
      h('p', { class: 'kpi-valor' }, euros(m.prev.penalizadoRealCent)),
      h('p', { class: 'kpi-nota' }, chip('Sin cobrar', 'chip-aviso'), ` Recaudado hasta hoy: ${euros(m.prev.recaudadoCent)}. Se paga al final de la temporada.`)),
    h('article', { class: 'kpi' },
      h('p', { class: 'kpi-et' }, icono('trending-up', 'ic ic-s'), 'Bote bruto máximo previsto'),
      h('p', { class: 'kpi-valor kpi-valor-sec' }, euros(m.prev.boteBrutoMaxTeoricoCent)),
      h('p', { class: 'kpi-nota' }, `Máximo teórico: ${euros(m.prev.penalizadoRealCent)} + ${m.prev.jornadasRestantes} jornadas × ${euros(m.maxJornadaCent)}. Antes de descontar la exención del campeón.`)));
}

function ultimaJornada(m) {
  const j = m.ultima;
  if (!j) return null;
  const pen = [...j.penalizaciones].sort((a, b) => b.importeCent - a.importeCent);
  const total = pen.reduce((t, p) => t + p.importeCent, 0);
  return h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' },
      h('h2', null, `Última jornada · J${j.numero}`),
      h('a', { class: 'mas', href: `#jornada-${j.numero}` }, 'Ver jornada', icono('chevron-right', 'ic ic-s'))),
    h('ol', { class: 'podio-cola' }, pen.map((p) => h('li', null,
      enlaceParticipante(m, p.participanteId),
      h('span', { class: `importe ${p.importeCent >= 500 ? 'importe-max' : ''}` }, euros(p.importeCent))))),
    h('p', { class: 'tarjeta-pie' }, `Total de la jornada: ${euros(total)}`, ' · ', chip('Puntos no disponibles', 'chip-neutro')));
}

function clasificacionDeportiva(m) {
  if (m.hayPuntos) return null; // la implementación definitiva mostrará aquí la tabla por puntos
  return h('section', { class: 'tarjeta tarjeta-destacada' },
    h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Clasificación general'), chip('Pendiente de puntos', 'chip-neutro')),
    vacio({
      icono: 'trophy',
      titulo: 'La clasificación deportiva llegará con los puntos',
      texto: 'Todavía no se han incorporado las puntuaciones de las jornadas. No se muestran ceros ni estimaciones.',
      incluye: ['Posición y puntos totales', 'Diferencia con el líder', 'Subidas y bajadas respecto a la jornada anterior'],
      fantasma: 5,
    }));
}

function economicaResumida(m) {
  const filas = m.eco.filas.slice(0, 5);
  const max = m.eco.filas[0]?.penalizadoCent || 1;
  return h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' },
      h('h2', null, 'Clasificación económica'),
      h('a', { class: 'mas', href: '#clasificacion' }, 'Ver las 12', icono('chevron-right', 'ic ic-s'))),
    h('ol', { class: 'ranking' }, filas.map((f) => h('li', null,
      h('span', { class: 'pos' }, String(m.posEco.get(f.participanteId))),
      h('a', { class: 'ranking-persona', href: `#participante-${f.participanteId}` }, avatar(m.porId.get(f.participanteId), 's'), m.nombre(f.participanteId)),
      h('span', { class: 'barra-h', estilo: { '--p': `${(f.penalizadoCent / max) * 100}%` } }),
      h('span', { class: 'importe' }, euros(f.penalizadoCent))))),
    h('p', { class: 'tarjeta-pie' }, 'Ordenada por penalizaciones acumuladas (más penalizado arriba).'));
}

function accesos() {
  const items = [
    ['clasificacion', 'trophy', 'Clasificación', 'General y económica'],
    ['jornadas', 'calendar-days', 'Jornadas', 'Las 38 jornadas'],
    ['estadisticas', 'chart-column', 'Estadísticas', 'Récords y comparador'],
    ['economia', 'wallet', 'Economía', 'Bote, previsión y pagos'],
    ['reglamento', 'book-open', 'Reglamento', 'Penalizaciones y empates'],
  ];
  return h('nav', { class: 'accesos', 'aria-label': 'Accesos rápidos' }, items.map(([id, ic, t, sub]) =>
    h('a', { href: `#${id}` }, h('span', { class: 'acceso-ic' }, icono(ic)), h('span', null, h('b', null, t), h('small', null, sub)), icono('chevron-right', 'ic ic-s flecha'))));
}

export function vistaInicio(m) {
  return h('section', { class: 'vista vista-inicio' },
    hero(m),
    kpis(m),
    h('div', { class: 'rejilla-2' }, clasificacionDeportiva(m), ultimaJornada(m)),
    h('div', { class: 'rejilla-2' }, economicaResumida(m), h('div', { class: 'col' }, h('h2', { class: 'titulo-sec' }, 'Explorar'), accesos())));
}
