import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { analizarPuntosPegados, planificarImportacion, clasificacionGeneral, REGLA_2026_27 } from '../../app/js/dominio/index.js';
import { jornadasHistoricas } from './ayudas.js';

const TSV = new URL('../fixtures/puntos-2026-27-j1-j15.tsv', import.meta.url);
const SCRIPT = new URL('../../scripts/operar-jornadas.js', import.meta.url).pathname;
const ADMIN = '00000000-0000-0000-0000-0000000000aa';
const fx = JSON.parse(readFileSync(new URL('../fixtures/historico-2026-27.json', import.meta.url), 'utf8'));

function ejecutar(texto, ...extra) {
  const dir = mkdtempSync(join(tmpdir(), 'm158-'));
  const fichero = join(dir, 'p.tsv');
  writeFileSync(fichero, texto);
  return execFileSync(process.execPath, [SCRIPT, fichero, '--admin', ADMIN, ...extra], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

test('las 180 puntuaciones de J1–J15 cuadran con las 61 penalizaciones históricas (0 discrepancias)', () => {
  const { plantilla, jornadas } = jornadasHistoricas();
  const regla = REGLA_2026_27;
  const { jornadas: imp, errores } = analizarPuntosPegados(readFileSync(TSV, 'utf8'), fx.participantes, 38);
  assert.deepEqual(errores, []);
  assert.equal(imp.reduce((a, j) => a + j.puntuaciones.length, 0), 180);
  const plan = planificarImportacion(imp, jornadas, plantilla, regla);
  for (const p of plan) {
    assert.equal(p.accion, 'puntos-historicos', `J${p.numero}`);
    assert.deepEqual(p.discrepancias, [], `J${p.numero}`);
  }
  const j5 = imp.find((j) => j.numero === 5).puntuaciones.find((p) => p.participanteId === 'jaco');
  assert.deepEqual(j5, { participanteId: 'jaco', puntos: 0, saldoNegativo: true });
  const general = clasificacionGeneral(plan.map((p) => p.jornada), plantilla);
  assert.equal(general.sinDatos, false);
});

test('el script genera una simulación que termina siempre en rollback y usa las RPC del panel', () => {
  const sql = ejecutar(readFileSync(TSV, 'utf8'), '--modo', 'simular');
  assert.match(sql, /raise exception 'SIMULACION_REVERTIDA %', r;/);
  assert.equal((sql.match(/perform public\.anadir_puntos_historicos\(/g) ?? []).length, 15);
  assert.doesNotMatch(sql, /insert into public\.|update public\.|delete from public\./i);
  assert.match(sql, /"aal":"aal2"/);
  assert.match(sql, /'operacion', 'claude-mcp'/);
});

test('aplicar exige la aprobación y no fuerza rollback', () => {
  assert.throws(() => ejecutar(readFileSync(TSV, 'utf8'), '--modo', 'aplicar'), /aprobacion/);
  const sql = ejecutar(readFileSync(TSV, 'utf8'), '--modo', 'aplicar', '--aprobacion', 'Mario, 11/12/2026, mensaje del hilo');
  assert.doesNotMatch(sql, /SIMULACION_REVERTIDA/);
  assert.match(sql, /APLICADO/);
});

test('una jornada nueva se publica con las penalizaciones del motor y sin --corregir no pisa puntos', () => {
  const cab = `Jornada\t${fx.participantes.map((p) => p.nombre).join('\t')}`;
  const fila = `J16\t${fx.participantes.map((_, i) => (i === 0 ? '-4 SN' : String(40 + i))).join('\t')}`;
  const sql = ejecutar(`${cab}\n${fila}\n`, '--modo', 'simular');
  assert.match(sql, /perform public\.publicar_jornada\('2026-27', 16::smallint/);
  assert.match(sql, /ya tiene puntos/);
  assert.match(sql, /J16 ya está publicada/);
});

test('se detiene si los puntos no cuadran con el histórico (y dice jornada y participante)', () => {
  const malo = readFileSync(TSV, 'utf8').replace(/^J1\t27\t/m, 'J1\t99\t'); // Adri deja de ser último en J1
  assert.throws(() => ejecutar(malo, '--modo', 'simular'), /J1: .*adri/);
});

test('se detiene ante una celda ilegible o un participante que falta', () => {
  const malo = readFileSync(TSV, 'utf8').replace(/^J2\t49\t/m, 'J2\t4?\t');
  assert.throws(() => ejecutar(malo, '--modo', 'simular'), /Datos no válidos/);
});
