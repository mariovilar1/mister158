// Pruebas de interfaz (Playwright). La web se sirve como en GitHub Pages (raíz = app/) y las
// lecturas de Supabase se simulan con filas construidas desde el fixture real: sin red externa.
import { defineConfig, devices } from '@playwright/test';

const PUERTO = 8159;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/`,
    trace: 'off',
    serviceWorkers: 'block',
  },
  projects: [{
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      // En el contenedor de desarrollo el navegador viene preinstalado; en CI lo instala Playwright.
      launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
    },
  }],
  webServer: {
    command: `node scripts/servidor-estatico.js app ${PUERTO}`,
    url: `http://127.0.0.1:${PUERTO}/`,
    reuseExistingServer: !process.env.CI,
  },
});
