import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analizarPuntosPegados, planificarImportacion, resolverParticipante, numeroDeJornada, reglaDesdeTramos, REGLA_2026_27,
} from '../../app/js/dominio/index.js';
import { jornadasHistoricas, PLANTILLA_12 } from './ayudas.js';
import { inicialesDe } from '../../app/js/datos/mapeo.js';

// Puntos SINTÉTICOS: solo prueban el análisis; no son datos reales.
const { temporada, plantilla, jornadas } = jornadasHistoricas();
const fx = JSON.parse(JSON.stringify((await import('./ayudas.js')).cargarFixtureHistorico()));
const PART = fx.participantes.map((p) => ({ ...p, iniciales: inicialesDe(p.nombre) }));
const nombres = PART.map((p) => p.nombre);

const filaJornada = (n, base = 50) => [`J${n}`, ...PART.map((_, i) => String(base - i * 2.5).replace('.', ','))].join('\t');

test('reconoce participantes por nombre, id o iniciales, sin tildes ni mayúsculas', () => {
  assert.equal(resolverParticipante('BECERRA', PART), 'becerra');
  assert.equal(resolverParticipante('adr', PART), 'adri');
  assert.equal(resolverParticipante('Nadie', PART), null);
  assert.equal(numeroDeJornada('J12'), 12);
  assert.equal(numeroDeJornada('Jornada 3'), 3);
  assert.equal(numeroDeJornada('12'), 12);
  assert.equal(numeroDeJornada('Mario'), null);
});

test('pegado desde Excel con jornadas en filas (tabulador y coma decimal)', () => {
  const texto = [['Jornada', ...nombres].join('\t'), filaJornada(1), filaJornada(2, 40)].join('\r\n');
  const r = analizarPuntosPegados(texto, PART, 38);
  assert.deepEqual(r.errores, []);
  assert.equal(r.jornadas.length, 2);
  assert.equal(r.jornadas[0].puntuaciones.length, 12);
  assert.equal(r.jornadas[0].puntuaciones.find((p) => p.participanteId === PART[1].id).puntos, 47.5);
});

test('CSV con participantes en filas (punto y coma)', () => {
  const texto = ['Participante;J1;J2', ...PART.map((p, i) => `${p.nombre};${10 + i};${-i},25`)].join('\n');
  const r = analizarPuntosPegados(texto, PART, 38);
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.jornadas.map((j) => j.numero), [1, 2]);
  assert.equal(r.jornadas[1].puntuaciones.find((p) => p.participanteId === PART[3].id).puntos, -3.25);
});

test('celdas vacías, valores inválidos y columnas desconocidas se informan sin inventar ceros', () => {
  const fila = filaJornada(3).split('\t');
  fila[2] = '';
  fila[3] = '12,345';
  const texto = [['Jornada', ...nombres, 'Otro'].join('\t'), fila.join('\t'), 'J99\t1'].join('\n');
  const r = analizarPuntosPegados(texto, PART, 38);
  assert.equal(r.jornadas.length, 0, 'una jornada incompleta no se importa');
  assert.ok(r.errores.some((e) => e.includes('Otro')));
  assert.ok(r.errores.some((e) => e.includes('12,345')));
  assert.ok(r.errores.some((e) => e.includes('faltan los puntos')));
  assert.ok(r.errores.some((e) => e.includes('jornada 99')));
});

test('texto sin cabecera reconocible', () => {
  assert.equal(analizarPuntosPegados('a\tb\n1\t2', PART, 38).errores.length, 1);
  assert.equal(analizarPuntosPegados('', PART, 38).errores.length, 1);
});

test('plan: las históricas conservan sus penalizaciones y muestran discrepancias; las pendientes se publican', () => {
  const todas = [...jornadas, ...Array.from({ length: 23 }, (_, i) => ({ temporadaId: temporada.id, numero: 16 + i, estado: 'pendiente', origen: null, puntuaciones: null, penalizaciones: [], reglaId: null }))];
  const texto = [['Jornada', ...nombres].join('\t'), filaJornada(12), filaJornada(16)].join('\n');
  const { jornadas: imp } = analizarPuntosPegados(texto, PART, 38);
  const plan = planificarImportacion(imp, todas, plantilla, REGLA_2026_27);
  const j12 = plan.find((p) => p.numero === 12);
  assert.equal(j12.accion, 'puntos-historicos');
  assert.deepEqual(j12.jornada.penalizaciones, jornadas[11].penalizaciones, 'J12 conserva el histórico');
  assert.ok(j12.discrepancias.length > 0, 'los puntos sintéticos no cuadran con el histórico');
  const j16 = plan.find((p) => p.numero === 16);
  assert.equal(j16.accion, 'publicar');
  assert.equal(j16.jornada.penalizaciones.reduce((a, p) => a + p.importeCent, 0), 1400);
  const bloqueado = planificarImportacion(imp, todas, plantilla, REGLA_2026_27, { desactivados: ['jaco'] });
  assert.equal(bloqueado.find((p) => p.numero === 16).accion, 'error', 'D8: con un desactivado no se publica');
  assert.equal(bloqueado.find((p) => p.numero === 12).accion, 'puntos-historicos', 'añadir puntos históricos no publica nada');
});

test('regla desde los tramos de la base de datos', () => {
  const r = reglaDesdeTramos('v1', [{ posicion_desde_cola: 2, importe_cent: 400 }, { posicion_desde_cola: 1, importe_cent: 500 }], 5);
  assert.deepEqual(r.tramosCent, [500, 400]);
  assert.throws(() => reglaDesdeTramos('v1', [{ posicion_desde_cola: 2, importe_cent: 400 }], 5));
  assert.ok(PLANTILLA_12.length === 12);
});
