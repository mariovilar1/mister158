// Utilidades de Playwright: simulación de Supabase y vigilancia de errores y peticiones externas.
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { filasDesdeFixture, responderConsulta } from '../fixtures/filas-supabase.js';
import { CONFIG } from '../../app/js/config.js';

export const FIXTURE = JSON.parse(readFileSync(new URL('../fixtures/historico-2026-27.json', import.meta.url), 'utf8'));
export const REST = `${CONFIG.supabase.url}/rest/v1/`;

/**
 * Prepara la página: tema, Supabase simulado y registro de errores y peticiones.
 * @param {import('@playwright/test').Page} page
 * @param {{ tema?: 'oscuro'|'claro', filas?: object, fallo?: number }} [op]
 */
export async function preparar(page, { tema = 'oscuro', filas = filasDesdeFixture(FIXTURE), fallo } = {}) {
  const registro = { errores: [], externas: [], supabase: [] };
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') registro.errores.push(m.text()); });
  page.on('pageerror', (e) => registro.errores.push(String(e)));
  await page.addInitScript((t) => localStorage.setItem('m158-tema', t), tema);
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.startsWith(REST)) {
      registro.supabase.push({ url, cabeceras: await route.request().allHeaders(), metodo: route.request().method() });
      if (fallo) return route.fulfill({ status: fallo, body: '{}' });
      const { cuerpo } = responderConsulta(filas, url.slice(REST.length));
      return cuerpo ? route.fulfill({ json: cuerpo }) : route.fulfill({ status: 404, body: '{}' });
    }
    if (url.startsWith('http://127.0.0.1:')) return route.continue();
    registro.externas.push(url);
    return route.abort();
  });
  return registro;
}

/** Navega a una ruta hash y espera a que la vista esté pintada. */
export async function ir(page, hash) {
  await page.goto(`./#${hash}`);
  await expect(page.locator('main .vista')).toBeVisible();
}

/** Sin desbordamiento horizontal. */
export async function sinDesbordar(page) {
  const { ancho, scroll } = await page.evaluate(() => ({ ancho: window.innerWidth, scroll: document.documentElement.scrollWidth }));
  expect(scroll, 'desbordamiento horizontal').toBeLessThanOrEqual(ancho);
}
