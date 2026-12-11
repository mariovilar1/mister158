import { h, icono, euros, vacio, chip, cabecera, avatar } from '../dom.js';
import { graficoBote } from '../graficos.js';

function magnitud({ ic, titulo, valor, tipo, texto, clase = '' }) {
  return h('article', { class: `magnitud ${clase}` },
    h('div', { class: 'magnitud-cab' }, h('p', { class: 'kpi-et' }, icono(ic, 'ic ic-s'), titulo), chip(tipo.texto, tipo.clase)),
    h('p', { class: 'magnitud-valor' }, valor),
    h('p', { class: 'kpi-nota' }, texto));
}

const DEF = { texto: 'Real', clase: 'chip-lima' };
const PREV = { texto: 'Previsión', clase: 'chip-neutro' };
const CIERRE = { texto: 'Al cierre', clase: 'chip-neutro' };

export function vistaEconomia(m) {
  const p = m.prev;
  const indeterminada = p.previsionPenalizacionesCampeonCent === null;
  const motivo = p.motivoIndeterminada === 'empate_en_cabeza' ? 'Hay empate en cabeza.' : 'Sin puntos no hay líder.';
  const cerrada = m.temporada.estado === 'cerrada';
  return h('section', { class: 'vista' },
    cabecera('Economía', 'Penalizaciones, previsiones, exenciones y pagos'),
    h('div', { class: 'aviso aviso-info' }, icono('info'),
      h('p', null, h('b', null, `Recaudado: ${euros(p.recaudadoCent)}.`), ` Los ${euros(p.penalizadoRealCent)} son penalizaciones acumuladas, no dinero cobrado. Los pagos se registran al final de la temporada.`)),
    h('div', { class: 'magnitudes' },
      magnitud({ ic: 'receipt', titulo: 'Penalizaciones acumuladas', valor: euros(p.penalizadoRealCent), tipo: DEF, clase: 'magnitud-principal', texto: `Generadas en ${p.jornadasJugadas} jornadas publicadas.` }),
      magnitud({ ic: 'trending-up', titulo: 'Bote bruto máximo previsto', valor: euros(p.boteBrutoMaxTeoricoCent), tipo: PREV, texto: `Si las ${p.jornadasRestantes} jornadas restantes reparten el máximo (${euros(m.maxJornadaCent)}). El redondeo de empates puede reducirlo.` }),
      magnitud({ ic: 'crown', titulo: 'Penalizaciones previstas del campeón', valor: indeterminada ? 'Indeterminada' : euros(p.previsionPenalizacionesCampeonCent), tipo: PREV, texto: indeterminada ? `${motivo} Se calculará con la media del líder.` : 'Acumulado del líder más su media por jornada restante.' }),
      magnitud({ ic: 'utensils', titulo: 'Previsión neta para la cena', valor: indeterminada ? 'Indeterminada' : euros(p.previsionNetaCenaCent), tipo: PREV, texto: 'Bote bruto máximo menos la exención prevista del campeón.' }),
      magnitud({ ic: 'shield-check', titulo: 'Exenciones', valor: cerrada ? euros(m.eco.totales.exentoCent) : 'Al cierre', tipo: CIERRE, texto: 'El campeón queda exento de todas sus penalizaciones. No se redistribuyen. El líder provisional no está exento.' }),
      magnitud({ ic: 'wallet', titulo: 'Recaudado (presupuesto de la cena)', valor: euros(p.recaudadoCent), tipo: DEF, texto: 'Dinero efectivamente pagado. Hoy no hay pagos registrados.' })),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Evolución del bote'),
        h('div', { class: 'leyenda' }, h('span', null, h('i', { class: 'linea-real' }), 'Real'), h('span', null, h('i', { class: 'linea-prev' }), 'Máximo teórico'))),
      graficoBote({ bote: m.bote, jornadasTotal: m.temporada.jornadasTotal, maxTeoricoCent: p.boteBrutoMaxTeoricoCent, maxJornadaCent: m.maxJornadaCent }),
      h('p', { class: 'tarjeta-pie' }, 'Toca o pasa el cursor por el gráfico, o usa las flechas del teclado, para ver cada jornada.')),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Situación por participante')),
      h('div', { class: 'scroll' }, h('table', { class: 'tabla' },
        h('thead', null, h('tr', null, ['Participante', 'Penalizado', 'Exención', 'Exigible', 'Pagado', 'Pendiente'].map((t, i) => h('th', { scope: 'col', class: i ? 'num' : '' }, t)))),
        h('tbody', null, m.eco.filas.map((f) => h('tr', null,
          h('th', { scope: 'row' }, h('a', { class: 'ranking-persona', href: `#participante-${f.participanteId}` }, avatar(m.porId.get(f.participanteId), 's'), m.nombre(f.participanteId))),
          h('td', { class: 'num fuerte' }, euros(f.penalizadoCent)),
          h('td', { class: 'num tenue' }, cerrada ? euros(f.exentoCent) : 'Al cierre'),
          h('td', { class: 'num tenue' }, cerrada ? euros(f.exigibleCent) : 'Al cierre'),
          h('td', { class: 'num' }, euros(f.pagadoCent)),
          h('td', { class: 'num tenue' }, cerrada ? euros(f.pendienteCent) : 'Al cierre')))),
        h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), h('td', { class: 'num fuerte' }, euros(m.eco.totales.penalizadoCent)),
          h('td', { class: 'num tenue' }, '—'), h('td', { class: 'num tenue' }, '—'), h('td', { class: 'num' }, euros(m.eco.totales.pagadoCent)), h('td', { class: 'num tenue' }, '—'))))),
      h('p', { class: 'tarjeta-pie' }, 'Exigible = penalizado − exención. Pendiente = exigible − pagado. Se fijan al cerrar la temporada, cuando se conoce al campeón.')),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Pagos'), chip('Al cierre', 'chip-neutro')),
      vacio({ icono: 'wallet', titulo: 'Todavía no hay pagos', texto: 'El administrador registrará los pagos al terminar la temporada. Entonces se verán aquí lo pagado y lo pendiente de cada participante.' })));
}
