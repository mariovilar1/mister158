import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularPenalizaciones, DatosIncompletosError, REGLA_2026_27 } from '../../app/js/dominio/index.js';
import { PLANTILLA_12, puntos12, mapa, prng } from './ayudas.js';

const calc = (p) => calcularPenalizaciones(p, PLANTILLA_12);

test('penalizaciones normales: 5, 4, 3 y 2 € a los cuatro últimos', () => {
  const r = calc(puntos12());
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 500, becerra: 400, david: 300, mateo: 200 });
  assert.equal(r.totalCent, 1400);
  assert.equal(r.sobranteCent, 0);
  assert.equal(r.reglaId, REGLA_2026_27.id);
});

test('empate de dos en el último puesto: (5 + 4) / 2 = 4,50 € cada uno', () => {
  const r = calc(puntos12({ becerra: 10 })); // jaco y becerra con 10
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 450, becerra: 450, david: 300, mateo: 200 });
  assert.equal(r.totalCent, 1400);
  const jaco = r.penalizaciones.find((p) => p.participanteId === 'jaco');
  assert.equal(jaco.posicionDesde, 11);
  assert.equal(jaco.posicionHasta, 12);
});

test('empate de tres en la cola: (5 + 4 + 3) / 3 = 4 € cada uno', () => {
  const r = calc(puntos12({ becerra: 10, david: 10 }));
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 400, becerra: 400, david: 400, mateo: 200 });
});

test('empate intermedio como en la jornada 1: (4 + 3) / 2 = 3,50 €', () => {
  const r = calc(puntos12({ david: 20 })); // becerra y david empatan en 2.º y 3.º por la cola
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 500, becerra: 350, david: 350, mateo: 200 });
});

test('empate que incluye una posición no penalizada: (2 + 0) / 2 = 1 €', () => {
  const r = calc(puntos12({ alex: 40 })); // alex y mateo, 4.º y 5.º por la cola
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 500, becerra: 400, david: 300, mateo: 100, alex: 100 });
  assert.equal(r.totalCent, 1400);
});

test('triple empate 3.º–5.º por la cola (caso J12): 5 / 3 -> 1,65 € y se pierden 0,05 €', () => {
  const r = calc(puntos12({ mateo: 30, alex: 30 })); // david, mateo y alex
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 500, becerra: 400, david: 165, mateo: 165, alex: 165 });
  assert.equal(r.totalCent, 1395);
  assert.equal(r.sobranteCent, 5);
});

test('empate de cinco que cruza al resto: (3 + 2 + 0 + 0 + 0) / 5 = 1 €', () => {
  const r = calc(puntos12({ mateo: 30, alex: 30, adri: 30, pedro: 30 }));
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 500, becerra: 400, david: 100, mateo: 100, alex: 100, adri: 100, pedro: 100 });
});

test('empate de dos fuera de la cola no penaliza a nadie más', () => {
  const r = calc(puntos12({ tato: 120, pablo: 80 }));
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 500, becerra: 400, david: 300, mateo: 200 });
});

test('empate de los 12: 14 / 12 -> 1,15 € cada uno y se pierden 0,20 €', () => {
  const todos = Object.fromEntries(PLANTILLA_12.map((id) => [id, 50]));
  const r = calc(puntos12(todos));
  assert.equal(r.penalizaciones.length, 12);
  assert.ok(r.penalizaciones.every((p) => p.importeCent === 115));
  assert.equal(r.totalCent, 1380);
  assert.equal(r.sobranteCent, 20);
});

test('admite puntos negativos y el cero como puntuación real', () => {
  const r = calc(puntos12({ jaco: -12, becerra: 0 }));
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 500, becerra: 400, david: 300, mateo: 200 });
});

test('el resultado no depende del orden de entrada', () => {
  const base = puntos12({ mateo: 30, alex: 30 });
  const a = calc(base);
  const b = calc([...base].reverse());
  assert.deepEqual(a, b);
});

test('ausencia de puntuaciones: no se calcula y no se rellenan ceros', () => {
  const sinJaco = puntos12().filter((p) => p.participanteId !== 'jaco');
  assert.throws(() => calc(sinJaco), (e) => e instanceof DatosIncompletosError && e.faltan.includes('jaco'));
  assert.throws(() => calc(puntos12({ jaco: null })), DatosIncompletosError);
  assert.throws(() => calc(puntos12({ jaco: undefined })), DatosIncompletosError);
  assert.throws(() => calc([]), DatosIncompletosError);
});

test('rechaza puntos con más de 2 decimales o no numéricos, duplicados y participantes ajenos', () => {
  assert.throws(() => calc(puntos12({ jaco: 10.555 })), TypeError);
  assert.throws(() => calc(puntos12({ jaco: 0.1 + 0.2 })), TypeError); // 0.30000000000000004 sin normalizar
  assert.throws(() => calc(puntos12({ jaco: Number.NaN })), TypeError);
  assert.throws(() => calc(puntos12({ jaco: 'diez' })), TypeError);
  assert.throws(() => calc(puntos12({ jaco: true })), TypeError);
  assert.throws(() => calc([...puntos12(), { participanteId: 'jaco', puntos: 3 }]), RangeError);
  assert.throws(() => calc([...puntos12(), { participanteId: 'intruso', puntos: 3 }]), RangeError);
});

test('propiedades con 2000 jornadas aleatorias: múltiplos de 0,05 €, total ≤ 14 € y sin pérdidas salvo redondeo', () => {
  const azar = prng(158);
  for (let i = 0; i < 2000; i++) {
    // Rango pequeño de puntos para forzar muchos empates.
    const p = PLANTILLA_12.map((id) => ({ participanteId: id, puntos: Math.floor(azar() * 6) - 1 }));
    const r = calc(p);
    assert.ok(r.totalCent <= 1400);
    assert.equal(r.totalCent + r.sobranteCent, 1400);
    for (const x of r.penalizaciones) {
      assert.equal(x.importeCent % 5, 0);
      assert.ok(x.importeCent > 0 && x.importeCent <= 500);
    }
    // Nadie con más puntos paga más que alguien con menos.
    const puntosDe = Object.fromEntries(p.map((x) => [x.participanteId, x.puntos]));
    const pago = mapa(r.penalizaciones);
    for (const a of PLANTILLA_12) for (const b of PLANTILLA_12) {
      if (puntosDe[a] > puntosDe[b]) assert.ok((pago[a] ?? 0) <= (pago[b] ?? 0));
    }
  }
});

test('D7: puntos decimales exactos; el empate se decide por igualdad exacta', () => {
  // 10,5 y "10,50" son el mismo valor: empatan en la cola.
  const r = calc(puntos12({ jaco: 10.5, becerra: '10,50' }));
  assert.deepEqual(mapa(r.penalizaciones), { jaco: 450, becerra: 450, david: 300, mateo: 200 });
  // 10,5 y 10,51 no empatan.
  const r2 = calc(puntos12({ jaco: 10.5, becerra: 10.51 }));
  assert.deepEqual(mapa(r2.penalizaciones), { jaco: 500, becerra: 400, david: 300, mateo: 200 });
});
