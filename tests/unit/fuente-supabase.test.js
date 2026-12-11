import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarDesdeSupabase, datosDesdeFilas } from '../../app/js/datos/fuente-supabase.js';
import { construirModelo } from '../../app/js/datos/modelo.js';
import { eurosACentimos } from '../../app/js/dominio/index.js';
import { filasDesdeFixture, responderConsulta } from '../fixtures/filas-supabase.js';
import { cargarFixtureHistorico } from './ayudas.js';

const CONEXION = { url: 'https://ejemplo.supabase.co', clavePublicable: 'sb_publishable_prueba' };

function fetchSimulado(filas, registro = []) {
  return async (url, opciones) => {
    registro.push({ url, opciones });
    const { cuerpo } = responderConsulta(filas, url.replace(`${CONEXION.url}/rest/v1/`, ''));
    if (!cuerpo) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => structuredClone(cuerpo) };
  };
}

test('la fuente de Supabase reproduce los datos reales: 209,95 €, 15 de 38 jornadas, sin puntos', async () => {
  const registro = [];
  const datos = await cargarDesdeSupabase(CONEXION, fetchSimulado(filasDesdeFixture(cargarFixtureHistorico()), registro));
  const m = construirModelo(datos);
  assert.equal(m.eco.totales.penalizadoCent, 20995);
  assert.equal(m.publicadas, 15);
  assert.equal(m.jornadas.length, 38);
  assert.equal(m.hayPuntos, false);
  assert.equal(m.filaEco.get('adri').penalizadoCent, 2815);
  assert.equal(m.participantes.length, 12);
  assert.equal(m.porId.get('becerra').iniciales, 'BEC');
  assert.equal(registro.length, 6);
  for (const { url, opciones } of registro) {
    assert.ok(!url.includes('select=*'), 'columnas explícitas');
    assert.deepEqual(Object.keys(opciones.headers).sort(), ['Accept', 'apikey'], 'sin Authorization ni sesión');
    assert.equal(opciones.credentials, 'omit');
  }
});

test('la fuente de Supabase y la local dan el mismo modelo económico', async () => {
  const fx = cargarFixtureHistorico();
  const m = construirModelo(await cargarDesdeSupabase(CONEXION, fetchSimulado(filasDesdeFixture(fx))));
  const esperado = Object.fromEntries(fx.participantes.map((p) => [p.id, 0]));
  for (const j of fx.jornadas) for (const p of j.penalizaciones) esperado[p.participanteId] += eurosACentimos(p.importe);
  for (const f of m.eco.filas) assert.equal(f.penalizadoCent, esperado[f.participanteId], f.participanteId);
});

test('un error HTTP no se convierte en datos vacíos', async () => {
  const pedir = async () => ({ ok: false, status: 401, json: async () => ({}) });
  await assert.rejects(cargarDesdeSupabase(CONEXION, pedir), /401/);
});

test('las jornadas que faltan en la base de datos son pendientes, no ceros; los puntos son exactos', () => {
  const filas = filasDesdeFixture(cargarFixtureHistorico(), { puntosSinteticos: { 15: { mario: '12.50', tato: 7 } } });
  filas.jornadas = filas.jornadas.slice(0, 20);
  const d = datosDesdeFilas({ ...filas, temporada: filas.temporada[0] });
  assert.equal(d.jornadas.length, 38);
  assert.equal(d.jornadas[30].estado, 'pendiente');
  assert.deepEqual(d.jornadas[30].penalizaciones, []);
  assert.equal(d.jornadas[14].puntuaciones.find((p) => p.participanteId === 'mario').puntos, 12.5);
});

test('el alias de temporada sustituye al nombre visible', () => {
  const filas = filasDesdeFixture(cargarFixtureHistorico());
  filas.plantilla[0].alias = 'Míster';
  const d = datosDesdeFilas({ ...filas, temporada: filas.temporada[0] });
  assert.ok(d.participantes.some((p) => p.nombre === 'Míster'));
});
