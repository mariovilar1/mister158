/**
 * Arranque de la web pública: tema, iconos, datos, navegación por hash y vistas.
 * @module main
 */
import { CONFIG } from './config.js';
import { cargarDesdeFixture } from './datos/fuente-local.js';
import { construirModelo } from './datos/modelo.js';
import { h, icono } from './ui/dom.js';
import { vistaInicio } from './ui/vistas/inicio.js';
import { vistaClasificacion } from './ui/vistas/clasificacion.js';
import { vistaJornadas, vistaJornada } from './ui/vistas/jornadas.js';
import { vistaEstadisticas } from './ui/vistas/estadisticas.js';
import { vistaEconomia } from './ui/vistas/economia.js';
import { vistaReglamento } from './ui/vistas/reglamento.js';
import { vistaParticipante } from './ui/vistas/participante.js';
import { vistaAdmin } from './ui/vistas/admin.js';

export const SECCIONES = [
  { id: 'inicio', texto: 'Inicio', icono: 'house', vista: vistaInicio },
  { id: 'clasificacion', texto: 'Clasificación', icono: 'trophy', vista: vistaClasificacion },
  { id: 'jornadas', texto: 'Jornadas', icono: 'calendar-days', vista: vistaJornadas },
  { id: 'estadisticas', texto: 'Estadísticas', icono: 'chart-column', vista: vistaEstadisticas },
  { id: 'economia', texto: 'Economía', icono: 'wallet', vista: vistaEconomia },
  { id: 'reglamento', texto: 'Reglamento', icono: 'book-open', vista: vistaReglamento },
];

const CLAVE_TEMA = 'm158-tema'; // solo la preferencia visual; nunca credenciales

function leerTema() {
  try { return localStorage.getItem(CLAVE_TEMA) === 'claro' ? 'claro' : 'oscuro'; } catch { return 'oscuro'; }
}

function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'claro' ? '#f3f4ef' : '#0a0b0a');
  for (const b of document.querySelectorAll('[data-accion="tema"]')) {
    b.setAttribute('aria-label', tema === 'claro' ? 'Activar modo oscuro' : 'Activar modo claro');
    b.replaceChildren(icono(tema === 'claro' ? 'moon' : 'sun'));
  }
}

function cambiarTema() {
  const nuevo = document.documentElement.dataset.tema === 'claro' ? 'oscuro' : 'claro';
  try { localStorage.setItem(CLAVE_TEMA, nuevo); } catch { /* sin almacenamiento: solo esta visita */ }
  aplicarTema(nuevo);
}

async function cargarIconos() {
  const resp = await fetch(new URL('../iconos/iconos.svg', import.meta.url), { credentials: 'same-origin' });
  const doc = new DOMParser().parseFromString(await resp.text(), 'image/svg+xml');
  const sprite = document.importNode(doc.documentElement, true);
  sprite.setAttribute('aria-hidden', 'true');
  sprite.classList.add('sprite');
  document.body.prepend(sprite);
}

function ruta() {
  const hash = decodeURIComponent(location.hash.replace(/^#/, '')) || 'inicio';
  const jornada = /^jornada-(\d{1,2})$/.exec(hash);
  if (jornada) return { seccion: 'jornadas', render: (m) => vistaJornada(m, Number(jornada[1])) };
  const part = /^participante-([a-z0-9-]{1,30})$/.exec(hash);
  if (part) return { seccion: 'clasificacion', render: (m) => vistaParticipante(m, part[1]) };
  if (hash === 'admin') return { seccion: null, render: vistaAdmin };
  const sec = SECCIONES.find((x) => x.id === hash) ?? SECCIONES[0];
  return { seccion: sec.id, render: sec.vista };
}

function pintar(m, enfocar = true) {
  const { seccion, render } = ruta();
  for (const a of document.querySelectorAll('[data-nav]')) {
    if (a.dataset.nav === seccion) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const main = document.getElementById('contenido');
  let vista;
  try {
    vista = render(m);
  } catch (e) {
    console.error(e);
    vista = h('section', { class: 'vista' }, h('div', { class: 'aviso aviso-error' }, icono('circle-alert'), 'No se ha podido mostrar esta sección.'));
  }
  main.replaceChildren(vista);
  if (enfocar) main.focus({ preventScroll: true }); // al navegar, el lector de pantalla empieza por el contenido
  window.scrollTo({ top: 0 });
  const titulo = vista.querySelector('h1')?.textContent;
  document.title = titulo && titulo !== 'MISTER 158' ? `${titulo} · MISTER 158` : 'MISTER 158';
}

async function iniciar() {
  aplicarTema(leerTema());
  for (const b of document.querySelectorAll('[data-accion="tema"]')) b.addEventListener('click', cambiarTema);
  const main = document.getElementById('contenido');
  try {
    await cargarIconos();
    aplicarTema(leerTema());
    if (CONFIG.fuente !== 'local') throw new Error('Fuente de datos no disponible en el prototipo');
    const m = construirModelo(await cargarDesdeFixture(CONFIG.datosLocales));
    document.body.classList.add('listo');
    pintar(m, false);
    window.addEventListener('hashchange', () => pintar(m));
  } catch (e) {
    console.error(e);
    main.replaceChildren(h('section', { class: 'vista' }, h('div', { class: 'aviso aviso-error' }, 'No se han podido cargar los datos de la liga. Vuelve a intentarlo en unos minutos.')));
  }
}

iniciar();
