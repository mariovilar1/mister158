/**
 * Editor de jornada: puntos de toda la plantilla, vista previa en vivo y publicación.
 * Es la operación más frecuente: por defecto se abre la próxima jornada pendiente.
 * @module admin/jornada
 */
import { h, icono, avatar, euros, chip } from '../ui/dom.js';
import { aviso, confirmar, ejecutar } from './ui.js';
import {
  puntosACentesimas, formatearPuntos, calcularPenalizaciones, publicarJornada, anadirPuntosAJornadaHistorica,
  clasificacionJornada, guardarJornadaParcial, ORIGEN,
} from '../dominio/index.js';
import { argumentosPublicarJornada, argumentosPuntosHistoricos, argumentosJornadaParcial } from '../datos/mapeo.js';

/** Próxima jornada a rellenar: la primera pendiente o, si no hay, la última. */
export function jornadaPorDefecto(m) {
  return (m.jornadas.find((j) => j.estado === 'pendiente') ?? m.jornadas.at(-1)).numero;
}

function selector(m, actual) {
  return h('nav', { class: 'selector-jornadas', 'aria-label': 'Elegir jornada' }, m.jornadas.map((j) => {
    const conPuntos = Array.isArray(j.puntuaciones) && j.puntuaciones.length > 0;
    const clase = j.estado === 'parcial' ? 'parcial' : j.estado !== 'publicada' ? 'pendiente' : conPuntos ? 'completa' : 'sin-puntos';
    return h('a', {
      href: `#admin-jornada-${j.numero}`, class: `sj ${clase}`, 'aria-current': j.numero === actual ? 'page' : null,
      title: j.estado === 'parcial' ? 'Parcial' : j.estado !== 'publicada' ? 'Pendiente' : conPuntos ? 'Con puntos' : 'Sin puntos',
    }, String(j.numero));
  }));
}

function estadoJornada(j) {
  if (j.origen === ORIGEN.HISTORICO) return chip('Histórica', 'chip-lima');
  if (j.estado === 'parcial') return chip('Parcial', 'chip-parcial');
  return j.estado === 'publicada' ? chip('Publicada', 'chip-lima') : chip('Pendiente');
}

export function vistaEditorJornada(ctx, numeroPedido, repintar) {
  const m = ctx.m;
  const numero = numeroPedido && numeroPedido <= m.temporada.jornadasTotal ? numeroPedido : jornadaPorDefecto(m);
  const j = m.jornadas[numero - 1];
  const historica = j.origen === ORIGEN.HISTORICO;
  const cerrada = m.temporada.estado === 'cerrada';
  const previos = new Map((j.puntuaciones ?? []).map((p) => [p.participanteId, p.puntos]));
  const previosSaldo = new Set((j.puntuaciones ?? []).filter((p) => p.saldoNegativo === true).map((p) => p.participanteId));
  const orden = [...m.participantes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const salida = h('div', { 'aria-live': 'polite' }, ctx.mensaje ? aviso('ok', ctx.mensaje) : null);
  ctx.mensaje = null;

  const filas = new Map();
  const lista = h('ol', { class: 'editor-filas' }, orden.map((p) => {
    const entrada = h('input', {
      class: 'entrada entrada-puntos', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next',
      'aria-label': `Puntos de ${p.nombre}`, name: `puntos-${p.id}`,
      value: previos.has(p.id) ? formatearPuntos(puntosACentesimas(previos.get(p.id))) : '',
    });
    const pos = h('span', { class: 'ef-pos' });
    const pen = h('span', { class: 'ef-pen' });
    // D11: estado de Mister «Saldo negativo, no puntúa». Los puntos se escriben igualmente (los efectivos de Mister).
    const saldo = h('input', { type: 'checkbox', name: `saldo-${p.id}`, checked: previosSaldo.has(p.id), 'aria-label': `${p.nombre}: saldo negativo, no puntúa` });
    filas.set(p.id, { entrada, pos, pen, saldo });
    return h('li', { class: 'editor-fila' }, pos, h('span', { class: 'ef-persona' }, avatar(p, 's'), h('span', null, p.nombre)), entrada,
      h('label', { class: 'ef-sn', title: 'Saldo negativo: no puntúa (queda último a efectos de penalizaciones)' }, saldo, 'SN'), pen);
  }));

  const resumen = h('div', { class: 'editor-resumen', 'aria-live': 'polite' });
  const boton = h('button', { type: 'submit', class: 'boton' });
  // D13: puntos provisionales (sin penalizaciones) en jornadas no finalizadas.
  const admiteParcial = !historica && j.estado !== 'publicada';
  const botonParcial = admiteParcial ? h('button', { type: 'button', class: 'boton boton-sec' }) : null;
  let calculo = null;
  let ultimas = null;

  const recalcular = () => {
    calculo = null;
    ultimas = null;
    const puntuaciones = [];
    let completas = true;
    for (const [id, f] of filas) {
      const v = f.entrada.value.trim();
      f.entrada.removeAttribute('aria-invalid');
      f.pos.textContent = '';
      f.pen.textContent = '';
      f.pen.className = 'ef-pen';
      if (v === '') { completas = false; continue; }
      try { puntosACentesimas(v); puntuaciones.push({ participanteId: id, puntos: v, ...(f.saldo.checked ? { saldoNegativo: true } : {}) }); } catch { f.entrada.setAttribute('aria-invalid', 'true'); completas = false; }
    }
    if (!completas) {
      resumen.replaceChildren(h('p', { class: 'tenue' }, `${puntuaciones.length} de ${filas.size} con puntos`));
      boton.disabled = true;
      if (botonParcial) botonParcial.disabled = true;
      return;
    }
    ultimas = puntuaciones;
    if (botonParcial) botonParcial.disabled = cerrada;
    try {
      if (historica) {
        const r = anadirPuntosAJornadaHistorica(j, puntuaciones, m.plantilla, m.regla);
        const regla = new Map(calcularPenalizaciones(puntuaciones, m.plantilla, m.regla).penalizaciones.map((p) => [p.participanteId, p.importeCent]));
        calculo = { tipo: 'historica', jornada: r.jornada, discrepancias: r.discrepancias, regla };
      } else {
        const jornada = publicarJornada(j, puntuaciones, m.plantilla, m.regla, { desactivados: m.desactivados });
        calculo = { tipo: 'calculada', jornada, detalle: calcularPenalizaciones(puntuaciones, m.plantilla, m.regla).penalizaciones };
      }
    } catch (e) {
      resumen.replaceChildren(aviso('error', e.message));
      boton.disabled = true;
      return;
    }
    const clas = clasificacionJornada(calculo.jornada, m.plantilla);
    for (const f of clas.filas) filas.get(f.participanteId).pos.textContent = `${f.posicion}.º`;
    const penal = new Map(calculo.jornada.penalizaciones.map((p) => [p.participanteId, p.importeCent]));
    for (const [id, f] of filas) {
      const c = penal.get(id);
      f.pen.textContent = c ? euros(c) : '—';
      if (c) f.pen.classList.add('con-pen');
      if (calculo.tipo === 'historica' && (calculo.regla.get(id) ?? 0) !== (c ?? 0)) {
        f.pen.classList.add('discrepa');
        f.pen.title = `Con la regla: ${euros(calculo.regla.get(id) ?? 0)}`;
      }
    }
    const total = calculo.jornada.penalizaciones.reduce((a, p) => a + p.importeCent, 0);
    resumen.replaceChildren(...[
      h('p', null, 'Penalizaciones: ', h('b', null, euros(total))),
      calculo.tipo === 'historica' && calculo.discrepancias.length
        ? aviso('info', h('p', null, h('b', null, 'El histórico no cuadra con estos puntos. '), 'Se guardan los puntos y se conservan las penalizaciones originales:'),
          h('ul', { class: 'discrepancias' }, calculo.discrepancias.map((d) => h('li', null,
            `${m.nombre(d.participanteId)}: histórico ${euros(d.esperadoCent)} · con la regla ${euros(d.calculadoCent)}`))))
        : null].filter(Boolean));
    boton.disabled = cerrada;
  };

  const guardarParcial = async () => {
    if (!ultimas) return;
    let parcial;
    try { parcial = guardarJornadaParcial(j, ultimas, m.plantilla); } catch (e) { salida.replaceChildren(aviso('error', e.message)); return; }
    if (j.estado === 'parcial' && !(await confirmar({
      titulo: `Actualizar J${numero} parcial`, texto: 'Se sustituyen los puntos provisionales. No se generan penalizaciones.', aceptar: 'Actualizar',
    }))) return;
    await ejecutar(botonParcial, salida, async () => {
      await ctx.api.rpc('guardar_jornada_parcial', argumentosJornadaParcial(parcial));
      await ctx.trasGuardar();
      ctx.mensaje = `J${numero} guardada como parcial (puntos provisionales).`;
      repintar();
    });
  };

  const guardar = async () => {
    if (!calculo) return;
    const yaTenia = previos.size > 0;
    if (historica && yaTenia && !(await confirmar({ titulo: `Cambiar los puntos de J${numero}`, texto: 'Se sustituyen los puntos guardados. Las penalizaciones históricas no cambian.', aceptar: 'Guardar' }))) return;
    if (j.estado === 'parcial' && !(await confirmar({
      titulo: `Finalizar J${numero}`, texto: 'Los puntos provisionales se sustituyen por estos definitivos y se calculan las penalizaciones.', aceptar: 'Finalizar',
    }))) return;
    if (!historica && j.estado === 'publicada' && !(await confirmar({
      titulo: `Modificar J${numero}`, texto: 'La jornada ya está publicada: se sustituyen sus puntos y penalizaciones, y cambian las clasificaciones.', aceptar: 'Modificar', peligro: true,
    }))) return;
    await ejecutar(boton, salida, async () => {
      if (calculo.tipo === 'historica') await ctx.api.rpc('anadir_puntos_historicos', argumentosPuntosHistoricos(calculo.jornada));
      else await ctx.api.rpc('publicar_jornada', argumentosPublicarJornada(calculo.jornada, calculo.detalle));
      await ctx.trasGuardar();
      ctx.mensaje = historica ? `Puntos de J${numero} guardados.` : `J${numero} ${j.estado === 'publicada' ? 'actualizada' : 'publicada'}.`;
      repintar();
    });
  };

  boton.append(icono(j.estado === 'publicada' ? 'check' : 'zap', 'ic ic-s'),
    historica ? 'Guardar puntos' : j.estado === 'publicada' ? 'Guardar cambios' : j.estado === 'parcial' ? 'Finalizar jornada' : 'Publicar jornada');
  if (botonParcial) {
    botonParcial.append(icono('hourglass', 'ic ic-s'), j.estado === 'parcial' ? 'Actualizar parcial' : 'Guardar como parcial');
    botonParcial.addEventListener('click', guardarParcial);
  }
  const form = h('form', { class: 'editor', novalidate: true, oninput: recalcular, onsubmit: (e) => { e.preventDefault(); guardar(); } },
    lista, resumen, botonParcial ? h('div', { class: 'acciones' }, boton, botonParcial) : boton);
  recalcular();

  return h('div', { class: 'col-gap' },
    selector(m, numero),
    h('section', { class: 'tarjeta' },
      h('div', { class: 'tarjeta-cab' }, h('h2', null, `Jornada ${numero}`), estadoJornada(j)),
      cerrada ? aviso('info', 'La temporada está cerrada: no se pueden cambiar resultados.') : null,
      historica ? h('p', { class: 'tenue' }, 'Jornada histórica: se guardan los puntos y las penalizaciones originales no cambian.') : null,
      j.estado === 'parcial' ? h('p', { class: 'tenue' }, 'Jornada parcial: puntos provisionales, cuentan en la general y no generan penalizaciones.') : null,
      !historica && m.desactivados.length
        ? aviso('error', `Hay participantes desactivados (${m.desactivados.map((id) => m.nombre(id)).join(', ')}): no se pueden publicar jornadas (D8).`)
        : null,
      form, salida));
}
