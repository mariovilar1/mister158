import { test, expect } from '@playwright/test';
import { Simulador, conectar, CODIGO_OK } from './simulador.js';
import { ir, sinDesbordar, FIXTURE } from './ayudas.js';

const NOMBRES = FIXTURE.participantes.map((p) => p.nombre).sort((a, b) => a.localeCompare(b, 'es'));

async function entrar(page, sim, { codigo = CODIGO_OK } = {}) {
  await page.goto('./#admin');
  await page.getByLabel('Correo').fill(sim.usuario.email);
  await page.getByLabel('Contraseña').fill(sim.usuario.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByLabel(/Código/).fill(codigo);
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('.vista-admin, .acceso h2:text("Sin permisos")').first()).toBeVisible();
}

/** Rellena los puntos en el orden en que aparecen (alfabético). */
async function rellenar(page, valores) {
  for (const [i, nombre] of NOMBRES.entries()) await page.getByLabel(`Puntos de ${nombre}`).fill(String(valores[i]));
}

// Puntos SINTÉTICOS, solo para estas pruebas.
const PUNTOS = [61, 55.5, 48, 47, 40, 39.25, 33, 30, 28, 21, 18, 12];

test('primer acceso: contraseña, alta de TOTP con QR, código erróneo y correcto; sin contraseña guardada', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: false });
  const reg = await conectar(page, sim);
  await page.goto('./#admin');
  await page.getByLabel('Correo').fill(sim.usuario.email);
  await page.getByLabel('Contraseña').fill('mala');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toContainText('Correo o contraseña incorrectos');
  await page.getByLabel('Contraseña').fill(sim.usuario.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Configura la verificación en dos pasos' })).toBeVisible();
  await expect(page.locator('img.qr')).toHaveAttribute('src', /^data:image\/svg\+xml/);
  await expect(page.locator('.clave-manual code')).toHaveText('JBSWY3DPEHPK3PXP');
  await page.getByLabel('Código de comprobación').fill('000000');
  await page.getByRole('button', { name: 'Activar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Código incorrecto');
  await page.getByLabel('Código de comprobación').fill(CODIGO_OK);
  await page.getByRole('button', { name: 'Activar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Jornada 16' })).toBeVisible();
  const almacen = await page.evaluate(() => ({ local: { ...localStorage }, sesion: { ...sessionStorage } }));
  expect(Object.keys(almacen.local)).toEqual(['m158-tema']);
  expect(Object.keys(almacen.sesion)).toEqual(['m158-sesion']);
  expect(JSON.stringify(almacen)).not.toContain(sim.usuario.password);
  expect(reg.errores).toEqual([]);
  expect(reg.externas).toEqual([]);
});

test('acceso con dispositivo ya configurado y cierre de sesión', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await expect(page.getByRole('heading', { name: 'Jornada 16' })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('heading', { name: 'Acceso del administrador' })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test('una cuenta que no es la del administrador no entra al panel', async ({ page }) => {
  const sim = new Simulador({ admin: false, factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await expect(page.getByRole('heading', { name: 'Sin permisos' })).toBeVisible();
  await expect(page.locator('.editor')).toHaveCount(0);
});

test('publicar J16: vista previa, publicación con MFA y clasificación pública actualizada', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  const reg = await conectar(page, sim);
  await entrar(page, sim);
  const publicar = page.getByRole('button', { name: 'Publicar jornada' });
  await expect(publicar).toBeDisabled();
  await rellenar(page, PUNTOS);
  await expect(page.locator('.editor-resumen')).toContainText('14,00 €');
  await expect(page.locator('main')).not.toContainText('null');
  await expect(page.locator('.ef-pen.con-pen')).toHaveCount(4);
  await expect(page.locator('.editor-fila').first().locator('.ef-pos')).toHaveText(/\d+\.º/);
  await publicar.click();
  await expect(page.getByRole('status').filter({ hasText: 'J16 publicada' })).toBeVisible();
  const rpc = sim.escrituras.find((e) => e.destino === 'rpc/publicar_jornada');
  expect(rpc.cuerpo.p_numero).toBe(16);
  expect(rpc.cuerpo.p_puntuaciones).toHaveLength(12);
  expect(rpc.cuerpo.p_puntuaciones.find((p) => p.participante_id === 'adri').puntos).toBe('61.00');
  expect(rpc.cuerpo.p_penalizaciones.reduce((a, p) => a + p.importe_cent, 0)).toBe(1400);
  expect(rpc.cabeceras.authorization).toMatch(/^Bearer /);
  // La web pública refleja el cambio sin recargar la página.
  await page.goto('./#clasificacion');
  await expect(page.getByRole('tab', { name: 'Puntos' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.ranking-puntos li').first()).toContainText('Adri');
  await ir(page, 'jornadas');
  await expect(page.locator('.jornada-casilla').nth(15)).toContainText('Adri');
  await ir(page, 'inicio');
  await expect(page.locator('.hero-importe')).toHaveText('223,95 €');
  expect(reg.errores).toEqual([]);
});

test('editar una jornada publicada pide confirmación', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await rellenar(page, PUNTOS);
  await page.getByRole('button', { name: 'Publicar jornada' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'J16 publicada' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Jornada 17' })).toBeVisible(); // pasa a la siguiente pendiente
  await page.getByRole('link', { name: '16', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
  await page.getByLabel(`Puntos de ${NOMBRES[11]}`).fill('70');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toContainText('Modificar J16');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  expect(sim.escrituras.filter((e) => e.destino === 'rpc/publicar_jornada')).toHaveLength(1);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Modificar' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'J16 actualizada' })).toBeVisible();
  expect(sim.escrituras.filter((e) => e.destino === 'rpc/publicar_jornada')).toHaveLength(2);
});

test('jornada histórica: se guardan los puntos, se muestran discrepancias y el histórico no cambia', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await page.getByRole('link', { name: '12', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Jornada 12' })).toBeVisible();
  await rellenar(page, PUNTOS);
  await expect(page.locator('.editor-resumen')).toContainText('13,95 €');
  await expect(page.locator('.editor-resumen')).toContainText('no cuadra');
  await page.getByRole('button', { name: 'Guardar puntos' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Puntos de J12 guardados' })).toBeVisible();
  const rpc = sim.escrituras.find((e) => e.destino === 'rpc/anadir_puntos_historicos');
  expect(rpc.cuerpo.p_numero).toBe(12);
  expect(rpc.cuerpo).not.toHaveProperty('p_penalizaciones');
  await page.goto('./#jornada-12');
  await expect(page.locator('.chip-pen')).toHaveText('13,95 €');
});

test('importación masiva pegada desde Excel con vista previa y confirmación', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await page.getByRole('link', { name: 'Importar' }).click();
  const fila = (j, base) => [`J${j}`, ...NOMBRES.map((_, i) => String(base - i * 1.5).replace('.', ','))].join('\t');
  await page.getByLabel('Datos pegados').fill([['Jornada', ...NOMBRES].join('\t'), fila(1, 60), fila(2, 50), fila(16, 70)].join('\n'));
  await page.getByRole('button', { name: 'Revisar' }).click();
  const tabla = page.locator('table.tabla');
  await expect(tabla.locator('tbody tr')).toHaveCount(3);
  await expect(tabla).toContainText('Añadir puntos (histórica)');
  await expect(tabla).toContainText('Publicar');
  await page.getByRole('button', { name: 'Guardar 3 jornadas' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('status').filter({ hasText: '3 jornadas guardadas' })).toBeVisible();
  expect(sim.escrituras.map((e) => e.destino)).toEqual(['rpc/anadir_puntos_historicos', 'rpc/anadir_puntos_historicos', 'rpc/publicar_jornada']);
});

test('saldo negativo (D11): queda último en el editor, se guarda el estado y la web lo marca', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await rellenar(page, PUNTOS);
  // El de más puntos (primero en orden alfabético con 61) marca saldo negativo: pasa a ser último y paga 5 €.
  await page.getByLabel(`${NOMBRES[0]}: saldo negativo, no puntúa`).check();
  const fila = page.locator('.editor-fila').first();
  await expect(fila.locator('.ef-pos')).toHaveText('12.º');
  await expect(fila.locator('.ef-pen')).toHaveText('5,00 €');
  await page.getByRole('button', { name: 'Publicar jornada' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'J16 publicada' })).toBeVisible();
  const rpc = sim.escrituras.find((e) => e.destino === 'rpc/publicar_jornada');
  const conSaldo = rpc.cuerpo.p_puntuaciones.filter((p) => p.saldo_negativo === true);
  expect(conSaldo).toHaveLength(1);
  expect(conSaldo[0].puntos).toBe('61.00');
  expect(rpc.cuerpo.p_penalizaciones.find((p) => p.participante_id === conSaldo[0].participante_id).importe_cent).toBe(500);
  await page.goto('./#jornada-16');
  await expect(page.locator('.ranking-puntos li').last()).toContainText('SN');
  await expect(page.locator('.chip-sn')).toHaveCount(1);
});

test('jornada parcial (D13): guardar, corregir y finalizar sustituyendo los provisionales', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await page.goto('./#admin-jornada-23');
  await rellenar(page, PUNTOS);
  await page.getByRole('button', { name: 'Guardar como parcial' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'J23 guardada como parcial' })).toBeVisible();
  const rpc = sim.escrituras.find((e) => e.destino === 'rpc/guardar_jornada_parcial');
  expect(rpc.cuerpo.p_numero).toBe(23);
  expect(rpc.cuerpo.p_puntuaciones).toHaveLength(12);
  expect(rpc.cuerpo).not.toHaveProperty('p_penalizaciones');
  await expect(page.locator('.tarjeta-cab .chip-parcial')).toHaveText('Parcial');
  // Corrección de Mister: pide confirmación y vuelve a guardar como parcial.
  await page.getByLabel(`Puntos de ${NOMBRES[0]}`).fill('62');
  await page.getByRole('button', { name: 'Actualizar parcial' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Actualizar' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'J23 guardada como parcial' })).toBeVisible();
  expect(sim.escrituras.filter((e) => e.destino === 'rpc/guardar_jornada_parcial')).toHaveLength(2);
  // Finalizar: confirma y publica con penalizaciones; los puntos se sustituyen (12, sin duplicar).
  await page.getByRole('button', { name: 'Finalizar jornada' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Finalizar' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'J23 publicada' })).toBeVisible();
  const fin = sim.escrituras.find((e) => e.destino === 'rpc/publicar_jornada');
  expect(fin.cuerpo.p_numero).toBe(23);
  expect(fin.cuerpo.p_penalizaciones.reduce((a, p) => a + p.importe_cent, 0)).toBe(1400);
  expect(sim.filas.puntuaciones.filter((x) => x.jornada === 23)).toHaveLength(12);
  expect(sim.filas.jornadas.find((x) => x.numero === 23).estado).toBe('publicada');
});

test('importación con «SN»: se guarda el estado de saldo negativo', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await page.getByRole('link', { name: 'Importar' }).click();
  const fila = ['J16', ...NOMBRES.map((_, i) => (i === 3 ? '-4 SN' : String(60 - i)))].join('\t');
  await page.getByLabel('Datos pegados').fill([['Jornada', ...NOMBRES].join('\t'), fila].join('\n'));
  await page.getByRole('button', { name: 'Revisar' }).click();
  await page.getByRole('button', { name: 'Guardar 1 jornada' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('status').filter({ hasText: '1 jornada guardada' })).toBeVisible();
  const rpc = sim.escrituras.find((e) => e.destino === 'rpc/publicar_jornada');
  expect(rpc.cuerpo.p_puntuaciones.filter((p) => p.saldo_negativo === true).map((p) => p.puntos)).toEqual(['-4.00']);
});

test('importación con errores: no inventa datos y no guarda jornadas incompletas', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await page.goto('./#admin-importar');
  await page.getByLabel('Datos pegados').fill(`Jornada\t${NOMBRES.join('\t')}\nJ3\t10\t\t12`);
  await page.getByRole('button', { name: 'Revisar' }).click();
  await expect(page.getByRole('alert')).toContainText('faltan los puntos');
  await expect(page.locator('table.tabla')).toHaveCount(0);
  expect(sim.escrituras).toHaveLength(0);
});

test('sesión caducada: se pide entrar de nuevo y no se guarda nada', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await rellenar(page, PUNTOS);
  sim.caducar();
  await page.getByRole('button', { name: 'Publicar jornada' }).click();
  await expect(page.getByRole('heading', { name: 'Acceso del administrador' })).toBeVisible();
  await expect(page.getByText('La sesión ha caducado')).toBeVisible();
  expect(sim.filas.jornadas[15].estado).toBe('pendiente');
});

test('liga: cambiar nombre, desactivar con confirmación (D8) y registro de auditoría', async ({ page }) => {
  const sim = new Simulador({ factorVerificado: true });
  await conectar(page, sim);
  await entrar(page, sim);
  await page.getByRole('link', { name: 'Liga' }).click();
  await page.getByLabel('Nombre visible de Pepe').fill('José');
  await page.getByRole('button', { name: 'Guardar nombre de Pepe' }).click();
  await expect(page.getByText('Nombre cambiado a José')).toBeVisible();
  expect(sim.escrituras.at(-1).cuerpo).toEqual({ nombre: 'José', iniciales: 'JOS' });
  await page.locator('.liga-fila').filter({ has: page.getByLabel('Nombre visible de Jaco') }).getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByRole('dialog')).toContainText('D8');
  await page.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.locator('.liga-fila').filter({ has: page.getByLabel('Nombre visible de Jaco') })).toContainText('Desactivado');
  await expect(page.getByText(/Lista para cerrar|Quedan jornadas por publicar/)).toBeVisible();
  await page.getByRole('button', { name: 'Ver registro' }).click();
  await expect(page.locator('.auditoria li')).toHaveCount(1);
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Copia completa (JSON)' }).click();
  expect((await descarga).suggestedFilename()).toMatch(/^mister158-2026-27-.*\.json$/);
  await page.locator('.pestanas-admin').getByRole('link', { name: 'Jornadas' }).click();
  await expect(page.getByRole('alert')).toContainText('D8');
});

for (const [ancho, tema] of [[360, 'claro'], [390, 'oscuro'], [430, 'claro']]) {
  test(`panel en móvil ${ancho}px (${tema}) sin desbordamiento`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    const sim = new Simulador({ factorVerificado: true });
    const reg = await conectar(page, sim, { tema });
    await entrar(page, sim);
    for (const r of ['admin', 'admin-jornada-3', 'admin-importar', 'admin-liga']) {
      await page.goto(`./#${r}`);
      await expect(page.locator('.vista-admin')).toBeVisible();
      await sinDesbordar(page);
    }
    expect(reg.errores).toEqual([]);
  });
}
