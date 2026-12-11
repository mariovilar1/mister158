/**
 * Gráficos SVG propios (sin librerías): se dibujan al tamaño real y se redibujan al cambiar el ancho.
 * Interacción: puntero o teclado (flechas) seleccionan una jornada y muestran su detalle.
 * @module ui/graficos
 */
import { h, s, euros } from './dom.js';

/** Contenedor con SVG, leyenda accesible y tooltip; `dibujar(svg, ancho, alto, sel)` devuelve el índice máximo. */
function lienzo({ etiqueta, alto, dibujar, describir, total, inicial, indice }) {
  const svg = s('svg', { class: 'graf-svg', role: 'img', 'aria-label': etiqueta });
  const info = h('p', { class: 'graf-info', 'aria-live': 'polite' });
  const caja = h('div', { class: 'graf', tabindex: '0', estilo: { '--alto': `${alto}px` } }, svg);
  let sel = inicial;
  const pintar = () => {
    const w = caja.clientWidth;
    if (!w) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${alto}`);
    svg.replaceChildren();
    dibujar(svg, w, alto, sel);
    info.textContent = describir(sel);
  };
  const indiceDesdeX = (x) => {
    const r = caja.getBoundingClientRect();
    return Math.max(0, Math.min(total - 1, indice(x - r.left, r.width)));
  };
  caja.addEventListener('pointermove', (e) => { const i = indiceDesdeX(e.clientX); if (i !== sel) { sel = i; pintar(); } });
  caja.addEventListener('pointerdown', (e) => { sel = indiceDesdeX(e.clientX); pintar(); });
  caja.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      sel = Math.max(0, Math.min(total - 1, sel + (e.key === 'ArrowRight' ? 1 : -1)));
      pintar();
      e.preventDefault();
    }
  });
  const obs = new ResizeObserver(pintar);
  obs.observe(caja);
  return h('figure', { class: 'graf-fig' }, caja, info);
}

const escalaY = (maxCent) => {
  const paso = maxCent > 40000 ? 10000 : maxCent > 10000 ? 5000 : maxCent > 2000 ? 1000 : 100;
  const tope = Math.ceil(maxCent / paso) * paso || paso;
  return { tope, marcas: Array.from({ length: tope / paso + 1 }, (_, i) => i * paso) };
};

/**
 * Bote: acumulado real (línea sólida) y máximo teórico hasta la última jornada (discontinua).
 * @param {{ numero: number, acumuladoCent: number }[]} bote
 */
export function graficoBote({ bote, jornadasTotal, maxTeoricoCent, maxJornadaCent }) {
  const reales = [{ numero: 0, acumuladoCent: 0 }, ...bote];
  const ultima = reales.at(-1);
  const { tope, marcas } = escalaY(maxTeoricoCent);
  const total = jornadasTotal + 1;
  return lienzo({
    etiqueta: `Penalizaciones acumuladas por jornada hasta J${ultima.numero} y máximo teórico de ${euros(maxTeoricoCent)} en J${jornadasTotal}`,
    alto: 260,
    total,
    inicial: ultima.numero,
    indice: (xr, w) => Math.round(((xr - 44) / Math.max(w - 56, 1)) * jornadasTotal),
    describir: (i) => {
      if (i === 0) return 'Inicio de temporada: 0,00 €.';
      const r = reales.find((x) => x.numero === i);
      if (r) return `J${i}: ${euros(r.acumuladoCent)} acumulados (real).`;
      return `J${i}: hasta ${euros(ultima.acumuladoCent + (i - ultima.numero) * maxJornadaCent)} como máximo teórico (previsión).`;
    },
    dibujar: (svg, w, alto, sel) => {
      const iz = 44; const de = 12; const ar = 14; const ab = 26;
      const x = (n) => iz + (n / jornadasTotal) * (w - iz - de);
      const y = (c) => ar + (1 - c / tope) * (alto - ar - ab);
      const estrecho = w < 520;
      for (const mc of marcas) {
        svg.append(s('line', { class: 'graf-rejilla', x1: iz, x2: w - de, y1: y(mc), y2: y(mc) }));
        if (!estrecho || mc % (tope / 2) === 0 || mc === 0) svg.append(s('text', { class: 'graf-eje', x: iz - 8, y: y(mc) + 4, 'text-anchor': 'end' }, `${mc / 100} €`));
      }
      for (const n of estrecho ? [1, 19, 38] : [1, 10, 15, 20, 30, 38]) {
        if (n <= jornadasTotal) svg.append(s('text', { class: 'graf-eje', x: x(n), y: alto - 6, 'text-anchor': 'middle' }, `J${n}`));
      }
      const area = `M${x(0)},${y(0)} ${reales.map((r) => `L${x(r.numero)},${y(r.acumuladoCent)}`).join(' ')} L${x(ultima.numero)},${y(0)} Z`;
      svg.append(s('path', { class: 'graf-area', d: area }));
      svg.append(s('polyline', { class: 'graf-linea', points: reales.map((r) => `${x(r.numero)},${y(r.acumuladoCent)}`).join(' ') }));
      svg.append(s('line', { class: 'graf-prevision', x1: x(ultima.numero), y1: y(ultima.acumuladoCent), x2: x(jornadasTotal), y2: y(maxTeoricoCent) }));
      svg.append(s('circle', { class: 'graf-fin', cx: x(jornadasTotal), cy: y(maxTeoricoCent), r: 4 }));
      const c = sel <= ultima.numero ? (reales.find((r) => r.numero === sel)?.acumuladoCent ?? 0) : ultima.acumuladoCent + (sel - ultima.numero) * maxJornadaCent;
      svg.append(s('line', { class: 'graf-guia', x1: x(sel), x2: x(sel), y1: ar, y2: alto - ab }));
      svg.append(s('circle', { class: sel <= ultima.numero ? 'graf-punto' : 'graf-punto prevision', cx: x(sel), cy: y(c), r: 6 }));
    },
  });
}

/**
 * Penalización por jornada de un participante (barras) en las N jornadas de la temporada.
 * @param {{ numero: number, importeCent: number }[]} serie jornadas publicadas
 */
export function graficoPenalizacionesJornada({ serie, jornadasTotal, maxCent, nombre }) {
  const porNumero = new Map(serie.map((x) => [x.numero, x.importeCent]));
  const ultima = serie.at(-1)?.numero ?? 1;
  return lienzo({
    etiqueta: `Penalización de ${nombre} en cada jornada`,
    alto: 180,
    total: jornadasTotal,
    inicial: ultima - 1,
    indice: (xr, w) => Math.floor((xr - 36) / Math.max((w - 48) / jornadasTotal, 1)),
    describir: (i) => {
      const n = i + 1;
      if (!porNumero.has(n)) return `J${n}: pendiente.`;
      const c = porNumero.get(n);
      return c > 0 ? `J${n}: ${euros(c)} de penalización.` : `J${n}: sin penalización.`;
    },
    dibujar: (svg, w, alto, sel) => {
      const iz = 36; const de = 12; const ar = 10; const ab = 24;
      const paso = (w - iz - de) / jornadasTotal;
      const y = (c) => ar + (1 - c / maxCent) * (alto - ar - ab);
      for (const mc of [0, 200, 500]) {
        svg.append(s('line', { class: 'graf-rejilla', x1: iz, x2: w - de, y1: y(mc), y2: y(mc) }));
        svg.append(s('text', { class: 'graf-eje', x: iz - 6, y: y(mc) + 4, 'text-anchor': 'end' }, `${mc / 100} €`));
      }
      for (let i = 0; i < jornadasTotal; i += 1) {
        const n = i + 1;
        const bx = iz + i * paso + paso * 0.18;
        const bw = Math.max(paso * 0.64, 2);
        if (!porNumero.has(n)) {
          svg.append(s('rect', { class: 'graf-pendiente', x: bx, y: y(0) - 3, width: bw, height: 3, rx: 1 }));
        } else {
          const c = porNumero.get(n);
          const clase = c === 0 ? 'graf-cero' : c >= 500 ? 'graf-barra max' : 'graf-barra';
          const alto0 = c === 0 ? 3 : y(0) - y(c);
          svg.append(s('rect', { class: `${clase}${i === sel ? ' sel' : ''}`, x: bx, y: y(0) - alto0, width: bw, height: alto0, rx: 2 }));
        }
      }
      for (const n of w < 520 ? [1, 15, 38] : [1, 10, 15, 20, 30, 38]) {
        svg.append(s('text', { class: 'graf-eje', x: iz + (n - 0.5) * paso, y: alto - 6, 'text-anchor': 'middle' }, `J${n}`));
      }
    },
  });
}
