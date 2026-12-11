import { h, icono, euros, vacio, chip, cabecera, avatar } from '../dom.js';

function nombres(m, ids) {
  return ids.map((id) => m.nombre(id)).join(', ');
}

function tarjetaDato({ ic, titulo, ids, valor, sub, m }) {
  return h('article', { class: 'dato' },
    h('p', { class: 'dato-et' }, icono(ic, 'ic ic-s'), titulo),
    h('div', { class: 'dato-cuerpo' },
      ids.length === 1 ? avatar(m.porId.get(ids[0]), 'm') : null,
      h('div', null,
        h('p', { class: 'dato-quien' }, ids.length === 1 ? h('a', { href: `#participante-${ids[0]}` }, m.nombre(ids[0])) : nombres(m, ids)),
        h('p', { class: 'dato-valor' }, valor),
        sub ? h('p', { class: 'dato-sub' }, sub) : null)));
}

function tarjetaPendiente(ic, titulo, texto) {
  return h('article', { class: 'dato dato-vacio' },
    h('p', { class: 'dato-et' }, icono(ic, 'ic ic-s'), titulo),
    h('p', { class: 'dato-valor' }, '—'),
    h('p', { class: 'dato-sub' }, texto));
}

function mejorRacha(m) {
  let max = -1; let ids = [];
  for (const [id, r] of m.rachas) {
    if (r.maxima > max) { max = r.maxima; ids = [id]; } else if (r.maxima === max) ids.push(id);
  }
  const r = m.rachas.get(ids[0]);
  return { ids: ids.sort(), max, sub: ids.length === 1 ? `De J${r.desde} a J${r.hasta}` : 'Empate' };
}

function comparador(m) {
  const ids = [...m.plantilla].sort((a, b) => m.nombre(a).localeCompare(m.nombre(b)));
  const selA = h('select', { id: 'cmp-a', 'aria-label': 'Primer participante' }, ids.map((id) => h('option', { value: id }, m.nombre(id))));
  const selB = h('select', { id: 'cmp-b', 'aria-label': 'Segundo participante' }, ids.map((id) => h('option', { value: id }, m.nombre(id))));
  selA.value = m.eco.filas[0].participanteId;
  selB.value = m.eco.filas.at(-1).participanteId;
  const salida = h('div', { class: 'cmp-salida', 'aria-live': 'polite' });
  const pintar = () => {
    const [a, b] = [selA.value, selB.value];
    const fila = (et, va, vb, mejorMenor = true, fmt = String) => {
      const gana = va === vb ? 0 : (va < vb) === mejorMenor ? -1 : 1;
      return h('div', { class: 'cmp-fila' },
        h('span', { class: `cmp-v ${gana === -1 ? 'gana' : ''}` }, fmt(va)),
        h('span', { class: 'cmp-et' }, et),
        h('span', { class: `cmp-v ${gana === 1 ? 'gana' : ''}` }, fmt(vb)));
    };
    const ea = m.filaEco.get(a); const eb = m.filaEco.get(b);
    const ra = m.rachas.get(a); const rb = m.rachas.get(b);
    const serie = (id) => m.evol.get(id);
    const tira = h('div', { class: 'cmp-tira', 'aria-label': 'Penalización por jornada' },
      serie(a).map((x, i) => {
        const y = serie(b)[i];
        return h('div', { class: 'cmp-j' },
          h('span', { class: `cmp-c ${x.importeCent ? 'pen' : ''}`, title: `J${x.numero}: ${euros(x.importeCent)}` }),
          h('small', null, String(x.numero)),
          h('span', { class: `cmp-c ${y.importeCent ? 'pen' : ''}`, title: `J${y.numero}: ${euros(y.importeCent)}` }));
      }));
    salida.replaceChildren(
      h('div', { class: 'cmp-cab' },
        h('a', { href: `#participante-${a}`, class: 'cmp-persona' }, avatar(m.porId.get(a), 'l'), m.nombre(a)),
        h('span', { class: 'cmp-vs' }, 'VS'),
        h('a', { href: `#participante-${b}`, class: 'cmp-persona' }, avatar(m.porId.get(b), 'l'), m.nombre(b))),
      fila('Penalizado', ea.penalizadoCent, eb.penalizadoCent, true, euros),
      fila('Jornadas penalizadas', ea.jornadasPenalizado, eb.jornadasPenalizado),
      fila('Mejor racha sin penalización', ra.maxima, rb.maxima, false),
      fila('Racha actual', ra.actual, rb.actual, false),
      h('div', { class: 'cmp-fila cmp-fila-vacia' }, h('span', { class: 'cmp-v' }, '—'), h('span', { class: 'cmp-et' }, 'Puntos, media y victorias'), h('span', { class: 'cmp-v' }, '—')),
      tira);
  };
  selA.addEventListener('change', pintar);
  selB.addEventListener('change', pintar);
  pintar();
  return h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Comparador'), icono('arrow-left-right')),
    h('div', { class: 'cmp-selects' }, h('label', { class: 'select' }, selA), h('label', { class: 'select' }, selB)),
    salida,
    h('p', { class: 'tarjeta-pie' }, 'La comparación deportiva (puntos, media, victorias) se activará con las puntuaciones.'));
}

function penalizadasPorJornadas(m) {
  const filas = [...m.eco.filas].sort((a, b) => b.jornadasPenalizado - a.jornadasPenalizado || m.nombre(a.participanteId).localeCompare(m.nombre(b.participanteId)));
  return h('section', { class: 'tarjeta' },
    h('div', { class: 'tarjeta-cab' }, h('h2', null, 'Jornadas penalizadas'), chip(`de ${m.publicadas}`, 'chip-neutro')),
    h('ol', { class: 'puntos-lista' }, filas.map((f) => h('li', null,
      h('a', { href: `#participante-${f.participanteId}` }, m.nombre(f.participanteId)),
      h('span', { class: 'puntitos', 'aria-label': `${f.jornadasPenalizado} de ${m.publicadas}` },
        m.evol.get(f.participanteId).map((x) => h('i', { class: x.importeCent ? 'on' : '' }))),
      h('b', null, String(f.jornadasPenalizado))))));
}

export function vistaEstadisticas(m) {
  const { max, min } = m.extremosPen;
  const racha = mejorRacha(m);
  return h('section', { class: 'vista' },
    cabecera('Estadísticas', `Datos de ${m.publicadas} jornadas publicadas`),
    h('div', { class: 'datos' },
      tarjetaDato({ m, ic: 'flame', titulo: 'Más penalizado', ids: max.ids, valor: euros(max.valor), sub: `${m.filaEco.get(max.ids[0]).jornadasPenalizado} jornadas penalizadas` }),
      tarjetaDato({ m, ic: 'shield-check', titulo: 'Menos penalizado', ids: min.ids, valor: euros(min.valor), sub: `${m.filaEco.get(min.ids[0]).jornadasPenalizado} jornadas penalizadas` }),
      tarjetaDato({ m, ic: 'zap', titulo: 'Racha más larga sin penalización', ids: racha.ids, valor: `${racha.max} jornadas`, sub: racha.sub }),
      tarjetaPendiente('medal', 'Récord de puntos en una jornada', 'Disponible con los puntos'),
      tarjetaPendiente('crown', 'Más victorias de jornada', 'Disponible con los puntos'),
      tarjetaPendiente('target', 'Más veces último', 'Disponible con los puntos: las posiciones históricas no se deducen de los importes')),
    h('div', { class: 'rejilla-2' }, comparador(m), penalizadasPorJornadas(m)));
}
