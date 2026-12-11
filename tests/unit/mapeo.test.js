import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { publicarJornada, jornadaPendiente, calcularPenalizaciones, resumenEconomico } from '../../app/js/dominio/index.js';
import { argumentosPublicarJornada, argumentosImportarHistorica, jornadasDesdeFilas } from '../../app/js/datos/mapeo.js';
import { PLANTILLA_12, puntos12, jornadasHistoricas } from './ayudas.js';

test('argumentosPublicarJornada envía puntos como texto decimal exacto y penalizaciones en céntimos', () => {
  const p = puntos12({ jaco: -3.5, becerra: 0.1 });
  const j = publicarJornada(jornadaPendiente('2026-27', 16), p, PLANTILLA_12);
  const a = argumentosPublicarJornada(j, calcularPenalizaciones(p, PLANTILLA_12).penalizaciones);
  assert.equal(a.p_numero, 16);
  assert.equal(a.p_puntuaciones.find((x) => x.participante_id === 'jaco').puntos, '-3.50');
  assert.equal(a.p_puntuaciones.find((x) => x.participante_id === 'becerra').puntos, '0.10');
  assert.deepEqual(a.p_penalizaciones[0], { participante_id: 'jaco', importe_cent: 500, posicion_desde: 12, posicion_hasta: 12 });
  assert.equal(a.p_regla_id, j.reglaId);
  assert.throws(() => argumentosImportarHistorica(j));
});

test('las jornadas históricas se importan sin puntos y no se publican como calculadas', () => {
  const { jornadas } = jornadasHistoricas();
  const a = argumentosImportarHistorica(jornadas[11]);
  assert.equal(a.p_penalizaciones.length, 5);
  assert.ok(a.p_penalizaciones.every((p) => Number.isSafeInteger(p.importe_cent)));
  assert.throws(() => argumentosPublicarJornada(jornadas[11]));
});

test('ida y vuelta: filas de Supabase -> motor conserva importes y puntos exactos', () => {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const j16 = publicarJornada(jornadaPendiente(temporada.id, 16), puntos12({ mario: 12.25 }), plantilla);
  const todas = [...jornadas, j16];
  // Simula lo que devolvería PostgREST (numeric como texto o número).
  const filasJ = todas.map((j) => ({ temporada_id: j.temporadaId, numero: j.numero, estado: j.estado, origen: j.origen, regla_id: j.reglaId }));
  const filasP = j16.puntuaciones.map((p, i) => ({ temporada_id: temporada.id, jornada: 16, participante_id: p.participanteId, puntos: i % 2 ? String(p.puntos) : p.puntos }));
  const filasPen = todas.flatMap((j) => j.penalizaciones.map((p) => ({ temporada_id: j.temporadaId, jornada: j.numero, participante_id: p.participanteId, importe_cent: p.importeCent })));
  const reconstruidas = jornadasDesdeFilas(filasJ.reverse(), filasP, filasPen);
  assert.equal(reconstruidas.length, 16);
  assert.equal(reconstruidas[0].puntuaciones, null, 'J1 histórica sin puntos');
  assert.equal(reconstruidas[15].puntuaciones.find((p) => p.participanteId === 'mario').puntos, 12.25);
  assert.deepEqual(
    resumenEconomico({ temporada, plantilla, jornadas: reconstruidas }),
    resumenEconomico({ temporada, plantilla, jornadas: todas }),
  );
});

test('la prueba pgTAP de compatibilidad está generada con el motor actual', () => {
  execFileSync(process.execPath, ['scripts/generar-prueba-compatibilidad.js', '--comprobar'], { stdio: 'pipe' });
});
