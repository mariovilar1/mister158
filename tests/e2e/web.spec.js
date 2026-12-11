import { test, expect } from '@playwright/test';
import { preparar, ir, sinDesbordar, FIXTURE, REST } from './ayudas.js';
import { filasDesdeFixture } from '../fixtures/filas-supabase.js';
import { CONFIG } from '../../app/js/config.js';

const RUTAS = ['inicio', 'clasificacion', 'jornadas', 'estadisticas', 'jornada-12', 'jornada-16', 'participante-adri', 'admin'];

for (const ancho of [360, 390, 430]) {
  for (const tema of ['oscuro', 'claro']) {
    test(`móvil ${ancho}px, tema ${tema}: todas las vistas sin errores ni desbordamiento`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: 800 });
      const reg = await preparar(page, { tema });
      for (const r of RUTAS) {
        await ir(page, r);
        await expect(page.locator('html')).toHaveAttribute('data-tema', tema);
        await sinDesbordar(page);
      }
      await expect(page.locator('nav.lateral')).toBeVisible();
      expect(reg.errores).toEqual([]);
      expect(reg.externas).toEqual([]);
    });
  }
}

test('escritorio: navegación lateral y las cuatro secciones', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const reg = await preparar(page);
  await ir(page, 'inicio');
  const nav = page.locator('nav.lateral a');
  await expect(nav).toHaveText(['Inicio', 'Clasificación', 'Jornadas', 'Estadísticas']);
  for (const [i, h1] of [[1, 'Clasificación'], [2, 'Jornadas'], [3, 'Estadísticas']]) {
    await nav.nth(i).click();
    await expect(page.locator('main h1')).toHaveText(h1);
    await expect(nav.nth(i)).toHaveAttribute('aria-current', 'page');
  }
  expect(reg.errores).toEqual([]);
});

test('inicio: marcador con progreso y bote; sin previsiones ni esqueletos', async ({ page }) => {
  await preparar(page);
  await ir(page, 'inicio');
  const hero = page.locator('.hero');
  await expect(hero.locator('.hero-num')).toHaveText('15');
  await expect(hero.locator('.hero-de')).toHaveText('/ 38');
  await expect(hero.locator('.hero-importe')).toHaveText('209,95 €');
  await expect(hero.locator('.tira li.hecha')).toHaveCount(15);
  const texto = await page.locator('main').innerText();
  for (const prohibido of ['531,95', 'Sin cobrar', 'máximo', 'Se paga', 'cena', 'Previsión']) expect(texto).not.toContain(prohibido);
  await expect(page.locator('.fantasma')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Esperando los puntos' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Jornada 15' })).toBeVisible();
  await expect(page.locator('.vista-inicio > .tarjeta .ranking li')).toHaveCount(5);
});

test('clasificación: sin puntos abre Penalizaciones con los 12 y el bote real', async ({ page }) => {
  await preparar(page);
  await ir(page, 'clasificacion');
  await expect(page.getByRole('tab', { name: 'Penalizaciones' })).toHaveAttribute('aria-selected', 'true');
  const filas = page.locator('.ranking-completo li');
  await expect(filas).toHaveCount(12);
  await expect(filas.first()).toContainText('Adri');
  await expect(filas.first()).toContainText('28,15 €');
  await expect(page.locator('.importe-grande')).toHaveText('209,95 €');
  await page.getByRole('tab', { name: 'Puntos' }).click();
  await expect(page.getByRole('heading', { name: 'Esperando los puntos' })).toBeVisible();
});

test('jornadas: casillas sin importes; el detalle muestra las penalizaciones', async ({ page }) => {
  await preparar(page);
  await ir(page, 'jornadas');
  const casillas = page.locator('.jornada-casilla');
  await expect(casillas).toHaveCount(38);
  await expect(page.locator('.jornadas-rejilla')).not.toContainText('€');
  await expect(page.locator('.jornada-casilla.hecha')).toHaveCount(15);
  await expect(page.locator('.jornada-casilla.siguiente')).toContainText('Próxima');
  await casillas.nth(11).click();
  await expect(page.locator('main h1')).toHaveText('Jornada 12');
  const j12 = FIXTURE.jornadas.find((j) => j.numero === 12);
  await expect(page.locator('.podio-cola li')).toHaveCount(j12.penalizaciones.length);
  await expect(page.locator('.chip-pen')).toHaveText('13,95 €');
});

test('estadísticas: sin gráfico del bote; mapa de jornadas penalizadas en coral con leyenda', async ({ page }) => {
  await preparar(page, { tema: 'claro' });
  await ir(page, 'estadisticas');
  await expect(page.getByText('Evolución del bote')).toHaveCount(0);
  await expect(page.locator('.graf')).toHaveCount(0);
  await expect(page.locator('.leyenda')).toContainText('Penalizado');
  const pen = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--pen').trim());
  const color = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).backgroundColor);
  const muestra = await color('.muestra-pen');
  expect(await color('.puntitos i.on')).toBe(muestra);
  expect(await color('.cmp-c.pen')).toBe(muestra);
  expect(pen).toBe('#e0482a');
  await expect(page.getByRole('heading', { name: 'Comparador' })).toBeVisible();
  await page.locator('#cmp-b').selectOption('pablo');
  await expect(page.locator('.cmp-cab')).toContainText('Pablo');
});

test('con puntos: la clasificación deportiva pasa a primer plano y cada jornada muestra su ganador', async ({ page }) => {
  // Puntos SINTÉTICOS solo para esta prueba de interfaz.
  const ids = FIXTURE.participantes.map((p) => p.id);
  const puntos = Object.fromEntries(ids.map((id, i) => [id, 60 - i * 3.5]));
  await preparar(page, { filas: filasDesdeFixture(FIXTURE, { puntosSinteticos: { 15: puntos } }) });
  await ir(page, 'clasificacion');
  await expect(page.getByRole('tab', { name: 'Puntos' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.ranking-puntos li')).toHaveCount(12);
  const lider = FIXTURE.participantes[0].nombre;
  await expect(page.locator('.ranking-puntos li').first()).toContainText(lider);
  await ir(page, 'jornadas');
  await expect(page.locator('.jornada-casilla').nth(14)).toContainText(lider);
  await ir(page, 'jornada-15');
  await expect(page.locator('.tarjeta').first()).toContainText('Puntos');
  await ir(page, 'inicio');
  await expect(page.locator('.ranking-puntos li')).toHaveCount(5);
  await ir(page, `participante-${ids[0]}`);
  await expect(page.locator('.puntos-max .dato-valor')).toHaveText('60 pts');
  await expect(page.locator('.puntos-max .dato-sub')).toHaveText('J15');
  await expect(page.locator('.puntos-media .dato-valor')).toHaveText('60 pts');
  await expect(page.locator('.puntos-media .dato-sub')).toHaveText('1 jornada');
  // Una jornada pendiente seleccionada en el gráfico no muestra texto.
  await page.locator('.graf').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.graf-info')).toHaveText('');
});

test('jornadas parciales (D13): J23 y J30 a la vez, etiqueta «Parcial», aviso provisional y bote intacto', async ({ page }) => {
  // Puntos SINTÉTICOS solo para esta prueba de interfaz.
  const ids = FIXTURE.participantes.map((p) => p.id);
  const p15 = Object.fromEntries(ids.map((id, i) => [id, 60 - i * 3]));
  const p23 = Object.fromEntries(ids.map((id, i) => [id, i === ids.length - 1 ? 100 : 10]));
  const p30 = Object.fromEntries(ids.map((id) => [id, 1]));
  await preparar(page, { filas: filasDesdeFixture(FIXTURE, { puntosSinteticos: { 15: p15, 23: p23, 30: p30 }, parciales: [23, 30] }) });
  await ir(page, 'clasificacion');
  await expect(page.locator('.aviso-parcial')).toHaveText('Incluye J23 y J30 provisionales');
  // Los puntos parciales cuentan en la general: el último de la plantilla pasa a liderar.
  await expect(page.locator('.ranking-puntos li').first()).toContainText(FIXTURE.participantes.at(-1).nombre);
  await page.getByRole('tab', { name: 'Penalizaciones' }).click();
  await expect(page.locator('.importe-grande')).toHaveText('209,95 €');
  await ir(page, 'jornadas');
  await expect(page.locator('.jornada-casilla.parcial')).toHaveCount(2);
  await expect(page.locator('.jornada-casilla').nth(22)).toContainText('Parcial');
  await expect(page.locator('.jornada-casilla').nth(22).locator('.ic-xs')).toHaveCount(0); // sin trofeo de ganador
  await expect(page.getByRole('heading', { name: 'Jornadas' }).locator('..')).toContainText('15 de 38');
  await ir(page, 'jornada-23');
  await expect(page.locator('.chip-parcial')).toBeVisible();
  await expect(page.locator('.aviso-parcial')).toContainText('provisionales');
  await expect(page.locator('.ranking-puntos li')).toHaveCount(12);
  await expect(page.getByRole('heading', { name: 'Penalizaciones' })).toHaveCount(0);
  await ir(page, 'inicio');
  await expect(page.locator('.tira li.parcial')).toHaveCount(2);
  await expect(page.locator('.hero-importe')).toHaveText('209,95 €');
  await expect(page.locator('.tarjeta-destacada .aviso-parcial')).toBeVisible();
  await ir(page, 'estadisticas');
  await expect(page.locator('main')).toContainText('15 jornadas jugadas');
});

test('si Supabase falla se muestra un aviso, nunca datos inventados', async ({ page }) => {
  await preparar(page, { fallo: 503 });
  await page.goto('./#inicio');
  await expect(page.locator('.aviso-error')).toContainText('No se han podido cargar');
  await expect(page.locator('.hero')).toHaveCount(0);
});

test('seguridad: solo lecturas GET con la clave publicable y nada sensible en el almacenamiento', async ({ page }) => {
  const reg = await preparar(page);
  await ir(page, 'inicio');
  await page.getByRole('button', { name: /Activar modo/ }).click();
  expect(reg.supabase.length).toBe(6);
  for (const r of reg.supabase) {
    expect(r.metodo).toBe('GET');
    expect(r.cabeceras.apikey).toBe(CONFIG.supabase.clavePublicable);
    expect(r.cabeceras.apikey).toMatch(/^sb_publishable_/);
    expect(r.cabeceras.authorization).toBeUndefined();
    expect(r.url.startsWith(REST)).toBe(true);
  }
  const almacen = await page.evaluate(() => ({ local: Object.keys(localStorage), sesion: Object.keys(sessionStorage) }));
  expect(almacen).toEqual({ local: ['m158-tema'], sesion: [] });
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain(`connect-src 'self' ${CONFIG.supabase.url}`);
  expect(csp).not.toContain('unsafe');
  await ir(page, 'admin');
  await expect(page.locator('main form, main input')).toHaveCount(0);
});
