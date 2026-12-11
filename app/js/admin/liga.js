/**
 * Gestión de la liga: participantes, temporada (cierre y nueva), pagos, exportación, auditoría y seguridad.
 * @module admin/liga
 */
import { h, icono, euros, chip, avatar } from '../ui/dom.js';
import { aviso, campo, confirmar, ejecutar, descargar } from './ui.js';
import { validarCierre, eurosACentimos, formatearEuros, formatearPuntos, puntosACentesimas } from '../dominio/index.js';
import { inicialesDe } from '../datos/mapeo.js';
import { pantallaAlta } from './acceso.js';

const seccion = (titulo, ...hijos) => h('section', { class: 'tarjeta' }, h('div', { class: 'tarjeta-cab' }, h('h2', null, titulo)), ...hijos);

// ---------- Participantes ----------
function participantes(ctx, repintar) {
  const m = ctx.m;
  const salida = h('div', { 'aria-live': 'polite' });
  const filas = [...m.participantes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((p) => {
    const nombre = h('input', { class: 'entrada', value: p.nombre, maxlength: '30', 'aria-label': `Nombre visible de ${p.nombre}` });
    const guardar = h('button', { type: 'button', class: 'boton-icono', 'aria-label': `Guardar nombre de ${p.nombre}` }, icono('check'));
    guardar.addEventListener('click', () => {
      const nuevo = nombre.value.trim();
      if (!nuevo || nuevo === p.nombre) return;
      ejecutar(guardar, salida, async () => {
        await ctx.api.actualizar('participantes', `id=eq.${encodeURIComponent(p.id)}`, { nombre: nuevo, iniciales: inicialesDe(nuevo) || p.iniciales }, 'el nombre');
        await ctx.trasGuardar();
      }, { ok: `Nombre cambiado a ${nuevo}.` });
    });
    const estado = h('button', { type: 'button', class: `boton boton-sec ${p.activo ? '' : 'boton-peligro'}` },
      icono(p.activo ? 'user-x' : 'user-check', 'ic ic-s'), p.activo ? 'Desactivar' : 'Reactivar');
    estado.addEventListener('click', async () => {
      const motivo = h('input', { class: 'entrada', maxlength: '200', 'aria-label': 'Motivo (opcional)' });
      const ok = await confirmar(p.activo
        ? {
          titulo: `Desactivar a ${p.nombre}`, aceptar: 'Desactivar', peligro: true,
          texto: 'No se borra nada ni se recalcula el histórico. Mientras haya alguien desactivado no se pueden publicar jornadas nuevas (D8).',
          extra: campo('Motivo (opcional)', motivo),
        }
        : { titulo: `Reactivar a ${p.nombre}`, texto: 'Vuelve a la plantilla activa.', aceptar: 'Reactivar' });
      if (!ok) return;
      ejecutar(estado, salida, async () => {
        const cambios = p.activo ? { activo: false, motivo_baja: motivo.value.trim() || null } : { activo: true };
        await ctx.api.actualizar('temporada_participantes',
          `temporada_id=eq.${encodeURIComponent(m.temporada.id)}&participante_id=eq.${encodeURIComponent(p.id)}`, cambios, 'el estado');
        await ctx.trasGuardar();
        repintar();
      });
    });
    return h('li', { class: 'liga-fila' }, avatar(p, 's'), nombre, guardar, p.activo ? null : chip('Desactivado', 'chip-aviso'), estado);
  });
  return seccion('Participantes', h('ul', { class: 'liga-lista' }, filas), salida);
}

// ---------- Temporada ----------
const MOTIVOS = {
  ya_cerrada: 'La temporada ya está cerrada.',
  jornadas_pendientes: 'Quedan jornadas por publicar.',
  jornadas_sin_puntos: 'Hay jornadas sin puntos.',
  empate_en_cabeza: 'Hay empate en cabeza: el desempate está pendiente de decidir (D2).',
};

function siguienteId(id) {
  const [a, b] = id.split('-').map(Number);
  return `${a + 1}-${String((b + 1) % 100).padStart(2, '0')}`;
}

function temporada(ctx, repintar) {
  const m = ctx.m;
  const salida = h('div', { 'aria-live': 'polite' });
  if (m.temporada.estado === 'activa') {
    const v = validarCierre(m.temporada, m.jornadas, m.plantilla);
    const cerrar = h('button', { type: 'button', class: 'boton boton-peligro', disabled: !v.puedeCerrar }, icono('lock', 'ic ic-s'), 'Cerrar temporada');
    cerrar.addEventListener('click', async () => {
      const ok = await confirmar({
        titulo: 'Cerrar la temporada', peligro: true, aceptar: 'Cerrar temporada',
        texto: `Campeón: ${m.nombre(v.campeonId)} (exento de pagar sus penalizaciones). Después ya no se pueden cambiar resultados.`,
      });
      if (!ok) return;
      ejecutar(cerrar, salida, async () => {
        await ctx.api.actualizar('temporadas', `id=eq.${encodeURIComponent(m.temporada.id)}`, { estado: 'cerrada' }, 'el cierre');
        await ctx.trasGuardar();
        repintar();
      });
    });
    return seccion(`Temporada ${m.temporada.nombre}`,
      h('p', null, chip('En juego', 'chip-lima'), ` ${m.publicadas} de ${m.temporada.jornadasTotal} jornadas publicadas.`),
      v.puedeCerrar ? h('p', null, 'Lista para cerrar. Campeón: ', h('b', null, m.nombre(v.campeonId))) : h('ul', { class: 'motivos' }, v.motivos.map((x) => h('li', null, MOTIVOS[x] ?? x))),
      cerrar, salida);
  }

  // Cerrada: nueva temporada.
  const id = h('input', { class: 'entrada', value: siguienteId(m.temporada.id), pattern: '[0-9]{4}-[0-9]{2}', 'aria-label': 'Identificador' });
  const nombre = h('input', { class: 'entrada', value: siguienteId(m.temporada.id).replace('-', '/'), maxlength: '20' });
  const total = h('input', { class: 'entrada', type: 'number', min: '1', max: '60', value: String(m.temporada.jornadasTotal) });
  const marcas = m.todos.map((p) => {
    const c = h('input', { type: 'checkbox', value: p.id, checked: m.plantilla.includes(p.id) });
    return { p, c, el: h('label', { class: 'casilla' }, c, p.nombre) };
  });
  const nuevos = h('input', { class: 'entrada', placeholder: 'Nombres separados por comas' });
  const crear = h('button', { type: 'button', class: 'boton' }, icono('plus', 'ic ic-s'), 'Crear temporada');
  crear.addEventListener('click', async () => {
    const lista = [
      ...marcas.filter((x) => x.c.checked).map(({ p }) => ({ id: p.id, nombre: p.nombre, iniciales: p.iniciales })),
      ...nuevos.value.split(',').map((s) => s.trim()).filter(Boolean).map((n) => ({
        id: n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30),
        nombre: n, iniciales: inicialesDe(n),
      })),
    ];
    const ok = await confirmar({ titulo: `Crear la temporada ${nombre.value}`, texto: `${lista.length} participantes, ${total.value} jornadas y la misma regla de penalizaciones.`, aceptar: 'Crear' });
    if (!ok) return;
    ejecutar(crear, salida, async () => {
      await ctx.api.rpc('crear_temporada', { p_id: id.value.trim(), p_nombre: nombre.value.trim(), p_jornadas_total: Number(total.value), p_participantes: lista });
      await ctx.trasGuardar();
      repintar();
    });
  });
  return seccion(`Temporada ${m.temporada.nombre}`,
    h('p', null, chip('Cerrada'), ' Campeón: ', h('b', null, m.nombre(m.temporada.campeonId))),
    h('h3', null, 'Nueva temporada'),
    h('div', { class: 'rejilla-campos' }, campo('Identificador', id), campo('Nombre', nombre), campo('Jornadas', total)),
    h('fieldset', { class: 'casillas' }, h('legend', null, 'Plantilla'), marcas.map((x) => x.el)),
    campo('Participantes nuevos', nuevos),
    crear, salida);
}

// ---------- Pagos (solo al cierre) ----------
function pagos(ctx, repintar) {
  const m = ctx.m;
  if (m.temporada.estado !== 'cerrada') return null;
  const salida = h('div', { 'aria-live': 'polite' });
  const filas = m.eco.filas.map((f) => {
    const importe = h('input', { class: 'entrada entrada-corta', inputmode: 'decimal', placeholder: '0,00', 'aria-label': `Pago de ${m.nombre(f.participanteId)}` });
    const registrar = h('button', { type: 'button', class: 'boton-icono', 'aria-label': `Registrar pago de ${m.nombre(f.participanteId)}` }, icono('plus'));
    registrar.addEventListener('click', () => ejecutar(registrar, salida, async () => {
      const cent = eurosACentimos(importe.value.trim());
      if (cent <= 0) throw new Error('El importe debe ser mayor que cero.');
      await ctx.api.insertar('pagos', [{ temporada_id: m.temporada.id, participante_id: f.participanteId, importe_cent: cent }], 'el pago');
      await ctx.trasGuardar();
      repintar();
    }));
    return h('tr', null,
      h('th', { scope: 'row' }, m.nombre(f.participanteId), f.exentoCent ? chip('Campeón', 'chip-lima') : null),
      h('td', { class: 'num' }, euros(f.exigibleCent)), h('td', { class: 'num' }, euros(f.pagadoCent)), h('td', { class: 'num' }, euros(f.pendienteCent)),
      h('td', null, h('div', { class: 'fila-botones' }, importe, registrar)));
  });
  const registrados = m.pagosDetalle.map((p) => {
    const borrar = h('button', { type: 'button', class: 'boton-icono', 'aria-label': 'Borrar pago' }, icono('trash-2'));
    borrar.addEventListener('click', async () => {
      if (!(await confirmar({ titulo: 'Borrar pago', texto: `${m.nombre(p.participante_id)}: ${euros(p.importe_cent)}`, aceptar: 'Borrar', peligro: true }))) return;
      ejecutar(borrar, salida, async () => {
        await ctx.api.borrar('pagos', `id=eq.${Number(p.id)}`, 'el borrado');
        await ctx.trasGuardar();
        repintar();
      });
    });
    return h('li', null, `${p.fecha} · ${m.nombre(p.participante_id)} · ${euros(p.importe_cent)}`, borrar);
  });
  return seccion('Pagos',
    h('p', null, 'Bote: ', h('b', null, euros(m.eco.totales.exigibleCent ?? 0)), ' · Recaudado: ', h('b', null, euros(m.eco.totales.pagadoCent))),
    h('div', { class: 'scroll' }, h('table', { class: 'tabla' },
      h('thead', null, h('tr', null, ['Participante', 'A pagar', 'Pagado', 'Pendiente', 'Registrar'].map((t) => h('th', { scope: 'col', class: t === 'Participante' ? '' : 'num' }, t)))),
      h('tbody', null, filas))),
    registrados.length ? h('ul', { class: 'liga-lista' }, registrados) : null,
    salida);
}

// ---------- Exportar ----------
function exportar(ctx) {
  const m = ctx.m;
  const sello = new Date().toISOString().slice(0, 10);
  const json = () => descargar(`mister158-${m.temporada.id}-${sello}.json`, JSON.stringify({
    exportado: new Date().toISOString(),
    temporada: m.temporada,
    participantes: m.participantes.map(({ id, nombre, iniciales, activo }) => ({ id, nombre, iniciales, activo })),
    jornadas: m.jornadas.map(({ numero, estado, origen, puntuaciones, penalizaciones }) => ({ numero, estado, origen, puntuaciones, penalizaciones })),
    pagos: m.pagosDetalle,
    economia: m.eco.filas,
  }, null, 2), 'application/json');
  const csv = () => {
    const filas = [['jornada', 'participante', 'puntos', 'penalizacion_eur'].join(';')];
    for (const j of m.jornadas.filter((x) => x.estado === 'publicada')) {
      const pts = new Map((j.puntuaciones ?? []).map((p) => [p.participanteId, p.puntos]));
      const sn = new Set((j.puntuaciones ?? []).filter((p) => p.saldoNegativo === true).map((p) => p.participanteId));
      const pen = new Map(j.penalizaciones.map((p) => [p.participanteId, p.importeCent]));
      for (const id of m.plantilla) {
        filas.push([j.numero, m.nombre(id), pts.has(id) ? `${formatearPuntos(puntosACentesimas(pts.get(id)))}${sn.has(id) ? ' SN' : ''}` : '', formatearEuros(pen.get(id) ?? 0, { simbolo: false })].join(';'));
      }
    }
    descargar(`mister158-${m.temporada.id}-${sello}.csv`, `﻿${filas.join('\r\n')}\r\n`, 'text/csv;charset=utf-8');
  };
  return seccion('Exportar',
    h('div', { class: 'fila-botones' },
      h('button', { type: 'button', class: 'boton boton-sec', onclick: json }, icono('download', 'ic ic-s'), 'Copia completa (JSON)'),
      h('button', { type: 'button', class: 'boton boton-sec', onclick: csv }, icono('download', 'ic ic-s'), 'Resultados (CSV)')));
}

// ---------- Auditoría ----------
function resumenCambio(a) {
  const antes = a.fila_anterior ?? {};
  const despues = a.fila_nueva ?? {};
  const fila = despues.id ? despues : Object.keys(despues).length ? despues : antes;
  const clave = [fila.temporada_id, fila.jornada ?? fila.numero ? `J${fila.jornada ?? fila.numero}` : null, fila.participante_id ?? fila.id].filter(Boolean).join(' · ');
  const cambiados = a.accion === 'UPDATE'
    ? Object.keys(despues).filter((k) => JSON.stringify(antes[k]) !== JSON.stringify(despues[k]) && !['actualizada_en', 'publicada_en'].includes(k))
    : [];
  return `${clave}${cambiados.length ? ` (${cambiados.join(', ')})` : ''}`;
}

function auditoria(ctx) {
  const lista = h('ol', { class: 'auditoria' });
  const salida = h('div', { 'aria-live': 'polite' });
  let ultimo = null;
  const mas = h('button', { type: 'button', class: 'boton boton-sec' }, icono('history', 'ic ic-s'), 'Ver registro');
  const fecha = new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Europe/Madrid' });
  mas.addEventListener('click', () => ejecutar(mas, salida, async () => {
    const filas = await ctx.api.rpc('leer_auditoria', { p_limite: 50, p_antes_de: ultimo });
    for (const a of filas) {
      lista.append(h('li', null, h('time', { datetime: a.fecha }, fecha.format(new Date(a.fecha))),
        h('b', null, `${a.tabla} · ${{ INSERT: 'alta', UPDATE: 'cambio', DELETE: 'baja' }[a.accion] ?? a.accion}`), h('span', null, resumenCambio(a))));
    }
    ultimo = filas.at(-1)?.id ?? ultimo;
    mas.lastChild.textContent = filas.length < 50 ? 'No hay más' : 'Ver más';
    if (filas.length < 50) mas.disabled = true;
  }));
  return seccion('Registro de auditoría', lista, mas, salida);
}

// ---------- Seguridad ----------
function seguridad(ctx, repintar) {
  const salida = h('div', { 'aria-live': 'polite' });
  const otro = h('button', { type: 'button', class: 'boton boton-sec' }, icono('smartphone', 'ic ic-s'), 'Añadir otro dispositivo');
  const zona = h('div');
  otro.addEventListener('click', () => {
    zona.replaceChildren(pantallaAlta(ctx, () => { ctx.mensaje = 'Dispositivo añadido.'; repintar(); }, {
      titulo: 'Nuevo dispositivo de respaldo',
      volver: h('button', { type: 'button', class: 'boton boton-sec', onclick: () => zona.replaceChildren() }, 'Cancelar'),
    }));
  });
  return seccion('Seguridad',
    h('p', { class: 'tenue' }, 'Un segundo dispositivo (por ejemplo, otra app o el móvil de respaldo) evita quedarte sin acceso si pierdes el principal.'),
    otro, zona, salida);
}

export function vistaLiga(ctx, repintar) {
  const mensaje = ctx.mensaje;
  ctx.mensaje = null;
  return h('div', { class: 'col-gap' },
    mensaje ? aviso('ok', mensaje) : null,
    participantes(ctx, repintar), temporada(ctx, repintar), pagos(ctx, repintar), exportar(ctx), auditoria(ctx), seguridad(ctx, repintar));
}
