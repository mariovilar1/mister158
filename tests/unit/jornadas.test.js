import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  jornadaPendiente, publicarJornada, importarJornadaHistorica, resumenEconomico, ORIGEN,
} from '../../app/js/dominio/index.js';
import { PLANTILLA_12, puntos12, mapa, jornadasHistoricas } from './ayudas.js';

test('publicar una jornada guarda puntos y una instantánea de las penalizaciones', () => {
  const j = publicarJornada(jornadaPendiente('t', 16), puntos12(), PLANTILLA_12);
  assert.equal(j.estado, 'publicada');
  assert.equal(j.origen, ORIGEN.CALCULADO);
  assert.equal(j.puntuaciones.length, 12);
  assert.deepEqual(mapa(j.penalizaciones), { jaco: 500, becerra: 400, david: 300, mateo: 200 });
  assert.ok(j.reglaId);
});

test('editar una jornada anterior recalcula solo esa jornada y conserva el histórico', () => {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const j16 = publicarJornada(jornadaPendiente(temporada.id, 16), puntos12(), plantilla);
  const j17 = publicarJornada(jornadaPendiente(temporada.id, 17), puntos12({ mario: 5 }), plantilla);
  const antes = [...jornadas, j16, j17];
  const snapshotAntes = structuredClone(antes);

  // Corrección de la J16: jaco tenía en realidad 200 puntos.
  const j16b = publicarJornada(j16, puntos12({ jaco: 200 }), plantilla);
  const despues = [...jornadas, j16b, j17];

  assert.deepEqual(antes, snapshotAntes, 'las jornadas originales no se modifican');
  assert.deepEqual(mapa(j16b.penalizaciones), { becerra: 500, david: 400, mateo: 300, alex: 200 });
  assert.deepEqual(despues.slice(0, 15), antes.slice(0, 15), 'J1–J15 intactas');
  assert.deepEqual(despues[16], antes[16], 'J17 intacta');

  const ecoAntes = resumenEconomico({ temporada, plantilla, jornadas: antes });
  const ecoDespues = resumenEconomico({ temporada, plantilla, jornadas: despues });
  assert.equal(ecoAntes.totales.penalizadoCent, ecoDespues.totales.penalizadoCent);
  const por = (eco, id) => eco.filas.find((f) => f.participanteId === id).penalizadoCent;
  assert.equal(por(ecoDespues, 'jaco') - por(ecoAntes, 'jaco'), -500);
  assert.equal(por(ecoDespues, 'alex') - por(ecoAntes, 'alex'), 200);
});

test('importar histórico valida plantilla, duplicados, importes y máximo por jornada', () => {
  const imp = (penalizaciones) => importarJornadaHistorica({ temporadaId: 't', numero: 1, penalizaciones }, PLANTILLA_12);
  assert.throws(() => imp([{ participanteId: 'intruso', importeCent: 500 }]), RangeError);
  assert.throws(() => imp([{ participanteId: 'jaco', importeCent: 500 }, { participanteId: 'jaco', importeCent: 400 }]), RangeError);
  assert.throws(() => imp([{ participanteId: 'jaco', importeCent: 0 }]), RangeError);
  assert.throws(() => imp([{ participanteId: 'jaco', importeCent: 3.5 }]), TypeError);
  assert.throws(() => imp([
    { participanteId: 'jaco', importeCent: 500 }, { participanteId: 'becerra', importeCent: 500 },
    { participanteId: 'david', importeCent: 500 },
  ]), RangeError);
  const ok = imp([{ participanteId: 'jaco', importeCent: 500 }]);
  assert.equal(ok.origen, ORIGEN.HISTORICO);
  assert.equal(ok.puntuaciones, null);
});

test('una jornada pendiente no suma penalizaciones', () => {
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const eco = resumenEconomico({ temporada, plantilla, jornadas: [...jornadas, jornadaPendiente(temporada.id, 16)] });
  assert.equal(eco.totales.penalizadoCent, 20995);
  assert.throws(() => jornadaPendiente('t', 0), RangeError);
});

test('D8: con un participante desactivado no se publican jornadas y el histórico sigue intacto', async () => {
  const { ParticipanteDesactivadoError } = await import('../../app/js/dominio/index.js');
  const { temporada, plantilla, jornadas } = jornadasHistoricas();
  const antes = structuredClone(jornadas);
  assert.throws(
    () => publicarJornada(jornadaPendiente(temporada.id, 16), puntos12(), plantilla, undefined, { desactivados: ['jaco'] }),
    ParticipanteDesactivadoError,
  );
  assert.deepEqual(jornadas, antes);
  // La economía y las consultas siguen funcionando.
  assert.equal(resumenEconomico({ temporada, plantilla, jornadas }).totales.penalizadoCent, 20995);
});
