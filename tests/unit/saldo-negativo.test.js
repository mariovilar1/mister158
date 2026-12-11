// D11 — saldo negativo (aprobada por Mario el 11/12/2026). Puntos SINTÉTICOS: solo prueban el motor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularPenalizaciones, posicionesDeJornada, publicarJornada, jornadaPendiente, anadirPuntosAJornadaHistorica,
  analizarPuntosPegados, planificarImportacion, leerCelda, haySaldoNegativo, REGLA_2026_27, clasificacionJornada,
  clasificacionGeneral,
} from '../../app/js/dominio/index.js';
import { argumentosPublicarJornada, argumentosPuntosHistoricos, jornadasDesdeFilas } from '../../app/js/datos/mapeo.js';
import { PLANTILLA_12, puntos12, mapa, jornadasHistoricas, cargarFixtureHistorico } from './ayudas.js';

/** puntos12() da mario 120 … jaco 10; marca con saldo negativo a los ids indicados. */
const conSaldo = (ids, sobrescribir = {}) =>
  puntos12(sobrescribir).map((p) => (ids.includes(p.participanteId) ? { ...p, saldoNegativo: true } : p));
const calc = (p) => calcularPenalizaciones(p, PLANTILLA_12);

test('D11: uno con saldo negativo es último aunque tenga la mejor puntuación (5 €)', () => {
  const r = calc(conSaldo(['mario'])); // mario tiene 120, el máximo
  assert.deepEqual(mapa(r.penalizaciones), { mario: 500, jaco: 400, becerra: 300, david: 200 });
  const m = r.penalizaciones.find((p) => p.participanteId === 'mario');
  assert.equal(m.posicionDesde, 12);
  assert.equal(m.posicionHasta, 12);
});

test('D11: ejemplos aprobados de 1 a 5 participantes con saldo negativo', () => {
  const casos = [
    [['mario'], 500],
    [['mario', 'tato'], 450],
    [['mario', 'tato', 'rober'], 400],
    [['mario', 'tato', 'rober', 'pablo'], 350],
    [['mario', 'tato', 'rober', 'pablo', 'pepe'], 280],
  ];
  for (const [ids, cada] of casos) {
    const m = mapa(calc(conSaldo(ids)).penalizaciones);
    for (const id of ids) assert.equal(m[id], cada, `${ids.length} con saldo negativo: ${id}`);
  }
});

test('D11: las posiciones restantes se asignan por puntos, con la regla de empates de siempre', () => {
  // mario con saldo negativo (12.º); jaco y becerra empatan a 10 en 10.º–11.º: (4 + 3) / 2 = 3,50 €.
  const r = calc(conSaldo(['mario'], { becerra: 10 }));
  assert.deepEqual(mapa(r.penalizaciones), { mario: 500, jaco: 350, becerra: 350, david: 200 });
  assert.equal(r.totalCent, 1400);
});

test('D11: un 0 legítimo no es saldo negativo', () => {
  const legitimo = calc(puntos12({ mario: 0 })); // 0 es la peor puntuación, pero se ordena por puntos
  const marcado = calc(conSaldo(['mario'], { mario: 0 }));
  assert.equal(mapa(legitimo.penalizaciones).mario, 500);
  assert.equal(mapa(marcado.penalizaciones).mario, 500);
  // Con otro participante por debajo de 0, el 0 legítimo ya no es último; el marcado sí.
  assert.equal(mapa(calc(puntos12({ mario: 0, jaco: -3 })).penalizaciones).mario, 400);
  assert.equal(mapa(calc(conSaldo(['mario'], { mario: 0, jaco: -3 })).penalizaciones).mario, 500);
});

test('D11: posicionesDeJornada distingue puntos efectivos, estado y posición', () => {
  const pos = posicionesDeJornada(conSaldo(['mario', 'tato']), PLANTILLA_12);
  const mario = pos.find((p) => p.participanteId === 'mario');
  assert.deepEqual(mario, { participanteId: 'mario', puntos: 120, saldoNegativo: true, posicionDesde: 11, posicionHasta: 12 });
  const rober = pos.find((p) => p.participanteId === 'rober');
  assert.deepEqual(rober, { participanteId: 'rober', puntos: 100, saldoNegativo: false, posicionDesde: 1, posicionHasta: 1 });
});

test('D11: saldoNegativo debe ser booleano y se conserva al publicar', () => {
  const malo = puntos12().map((p, i) => (i === 0 ? { ...p, saldoNegativo: 'si' } : p));
  assert.throws(() => calc(malo), TypeError);
  const j = publicarJornada(jornadaPendiente('t', 16), conSaldo(['jaco']), PLANTILLA_12);
  assert.deepEqual(j.puntuaciones.find((p) => p.participanteId === 'jaco'), { participanteId: 'jaco', puntos: 10, saldoNegativo: true });
  assert.deepEqual(j.puntuaciones.find((p) => p.participanteId === 'mario'), { participanteId: 'mario', puntos: 120 });
  assert.equal(haySaldoNegativo(j.puntuaciones), true);
});

test('D11 no altera el histórico: las penalizaciones de J1–J15 se conservan', () => {
  const { jornadas, plantilla } = jornadasHistoricas();
  const j1 = jornadas.find((j) => j.numero === 1);
  const puntos = plantilla.map((id, i) => ({ participanteId: id, puntos: 100 - i, ...(i === 0 ? { saldoNegativo: true } : {}) }));
  const r = anadirPuntosAJornadaHistorica(j1, puntos, plantilla, REGLA_2026_27);
  assert.deepEqual(r.jornada.penalizaciones, j1.penalizaciones);
});

test('celdas importadas: puntos, «SN» y errores', () => {
  assert.deepEqual(leerCelda('-4 SN'), { puntos: -4, saldoNegativo: true });
  assert.deepEqual(leerCelda('0sn'), { puntos: 0, saldoNegativo: true });
  assert.deepEqual(leerCelda('12,5'), { puntos: 12.5, saldoNegativo: false });
  assert.deepEqual(leerCelda('0'), { puntos: 0, saldoNegativo: false });
  assert.equal(leerCelda('SN'), null);
  assert.equal(leerCelda('abc'), null);
  assert.equal(leerCelda('1,234'), null);
});

test('importación con «SN»: se analiza, conserva el estado y aplica D11 en la vista previa', () => {
  const fx = cargarFixtureHistorico();
  const part = fx.participantes;
  const { jornadas, plantilla } = jornadasHistoricas();
  const fila = (n, conMarca) => [`J${n}`, ...part.map((_, i) => (conMarca && i === 0 ? '-4 SN' : String(60 - i)))].join('\t');
  const texto = [['Jornada', ...part.map((p) => p.nombre)].join('\t'), fila(1, true), fila(2, false)].join('\n');
  const r = analizarPuntosPegados(texto, part, 38);
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.jornadas[0].puntuaciones[0], { participanteId: part[0].id, puntos: -4, saldoNegativo: true });
  assert.equal(r.jornadas[1].puntuaciones[0].saldoNegativo, undefined);

  const plan = planificarImportacion(r.jornadas, jornadas, plantilla, REGLA_2026_27);
  assert.deepEqual(plan.map((p) => p.accion), ['puntos-historicos', 'puntos-historicos']);
  const conMarca = plan[0].jornada.puntuaciones.find((p) => p.participanteId === part[0].id);
  assert.deepEqual(conMarca, { participanteId: part[0].id, puntos: -4, saldoNegativo: true });
});

test('D11 en la clasificación de la jornada: el marcado queda último aunque puntúe más', () => {
  const j = publicarJornada(jornadaPendiente('t', 16), conSaldo(['mario']), PLANTILLA_12);
  const c = clasificacionJornada(j, PLANTILLA_12);
  const ultimo = c.filas.at(-1);
  assert.deepEqual([ultimo.participanteId, ultimo.posicion, ultimo.saldoNegativo, ultimo.puntos], ['mario', 12, true, 120]);
  assert.equal(c.filas[0].participanteId, 'tato');
  assert.equal(c.filas[0].saldoNegativo, false);
});

test('D11 en la clasificación general: cuentan los puntos efectivos', () => {
  const j = publicarJornada(jornadaPendiente('t', 16), conSaldo(['jaco'], { jaco: -4 }), PLANTILLA_12);
  const g = clasificacionGeneral([j], PLANTILLA_12);
  assert.equal(g.filas.find((f) => f.participanteId === 'jaco').puntos, -4);
});

test('mapeo con Supabase: el estado viaja en los dos sentidos y un 0 legítimo no lo lleva', () => {
  const j = publicarJornada(jornadaPendiente('t', 16), conSaldo(['jaco'], { jaco: 0, becerra: 0 }), PLANTILLA_12);
  const args = argumentosPublicarJornada(j);
  assert.deepEqual(args.p_puntuaciones.find((p) => p.participante_id === 'jaco'), { participante_id: 'jaco', puntos: '0.00', saldo_negativo: true });
  assert.deepEqual(args.p_puntuaciones.find((p) => p.participante_id === 'becerra'), { participante_id: 'becerra', puntos: '0.00', saldo_negativo: false });
  const filas = args.p_puntuaciones.map((p) => ({ temporada_id: 't', jornada: 16, participante_id: p.participante_id, puntos: p.puntos, saldo_negativo: p.saldo_negativo }));
  const [leida] = jornadasDesdeFilas([{ temporada_id: 't', numero: 16, estado: 'publicada', origen: 'calculado', regla_id: 'x' }], filas, []);
  assert.deepEqual(leida.puntuaciones.find((p) => p.participanteId === 'jaco'), { participanteId: 'jaco', puntos: 0, saldoNegativo: true });
  assert.deepEqual(leida.puntuaciones.find((p) => p.participanteId === 'becerra'), { participanteId: 'becerra', puntos: 0 });

  const { jornadas, plantilla } = jornadasHistoricas();
  const r = anadirPuntosAJornadaHistorica(jornadas[0], plantilla.map((id, i) => ({ participanteId: id, puntos: i, ...(i === 3 ? { saldoNegativo: true } : {}) })), plantilla);
  const h = argumentosPuntosHistoricos(r.jornada);
  assert.equal(h.p_puntuaciones.filter((p) => p.saldo_negativo).length, 1);
});
