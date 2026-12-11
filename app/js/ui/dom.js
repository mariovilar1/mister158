/**
 * Construcción segura del DOM: todo texto entra como nodo de texto (nunca innerHTML).
 * @module ui/dom
 */
import { formatearEuros } from '../dominio/index.js';

const SVG = 'http://www.w3.org/2000/svg';

function poner(el, props) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'estilo') for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
}

function anadir(el, hijos) {
  for (const c of hijos.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Elemento HTML. */
export function h(tag, props, ...hijos) {
  const el = document.createElement(tag);
  poner(el, props);
  anadir(el, hijos);
  return el;
}

/** Elemento SVG. */
export function s(tag, props, ...hijos) {
  const el = document.createElementNS(SVG, tag);
  poner(el, props);
  anadir(el, hijos);
  return el;
}

/** Icono del sprite (decorativo salvo que se indique etiqueta). */
export function icono(id, clase = 'ic') {
  return s('svg', { class: clase, 'aria-hidden': 'true', focusable: 'false' }, s('use', { href: `#i-${id}` }));
}

/** Avatar con iniciales. El tono sale del id para que cada participante sea reconocible. */
export function avatar(p, tam = 'm') {
  let hash = 0;
  for (const c of p.id) hash = (hash * 31 + c.charCodeAt(0)) % 360;
  return h('span', { class: `avatar avatar-${tam}`, 'aria-hidden': 'true', estilo: { '--tono': String(hash) } }, p.iniciales);
}

export const euros = (cent) => formatearEuros(cent);

/** Estado vacío profesional para datos todavía no disponibles. */
export function vacio({ icono: ic = 'hourglass', titulo, texto, incluye = [], fantasma = 0 }) {
  return h('div', { class: 'vacio' },
    fantasma ? h('div', { class: 'fantasma', 'aria-hidden': 'true' },
      Array.from({ length: fantasma }, (_, i) => h('span', { estilo: { '--i': String(i) } }))) : null,
    h('div', { class: 'vacio-cuerpo' },
      h('span', { class: 'vacio-icono' }, icono(ic)),
      h('h3', null, titulo),
      h('p', null, texto),
      incluye.length ? h('ul', { class: 'vacio-lista' }, incluye.map((t) => h('li', null, icono('circle-check', 'ic ic-s'), t))) : null));
}

/** Cabecera de sección. */
export function cabecera(titulo, sub, ...extra) {
  return h('header', { class: 'cab' }, h('div', null, h('h1', null, titulo), sub ? h('p', { class: 'cab-sub' }, sub) : null), ...extra);
}

/** Etiqueta pequeña de estado. */
export const chip = (texto, tipo = '') => h('span', { class: `chip ${tipo}` }, texto);

/** Enlace a la ficha de un participante. */
export function enlaceParticipante(m, id, tam = 's') {
  const p = m.porId.get(id);
  return h('a', { class: 'persona', href: `#participante-${id}` }, avatar(p, tam), h('span', null, p.nombre));
}
