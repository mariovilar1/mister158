// Utilidades de prueba. Los puntos que se generan aquí son SINTÉTICOS y solo sirven para probar
// el motor; nunca se importan como datos reales.
import { readFileSync } from 'node:fs';
import { eurosACentimos, importarJornadaHistorica } from '../../app/js/dominio/index.js';

export const PLANTILLA_12 = ['mario', 'tato', 'rober', 'pablo', 'pepe', 'pedro', 'adri', 'alex', 'mateo', 'david', 'becerra', 'jaco'];

/** Construye puntuaciones a partir de un objeto { id: puntos }. */
export const pts = (obj) => Object.entries(obj).map(([participanteId, puntos]) => ({ participanteId, puntos }));

/** Puntuaciones de 12 participantes; por defecto todos distintos (mario 120 ... jaco 10). */
export function puntos12(sobrescribir = {}) {
  const base = Object.fromEntries(PLANTILLA_12.map((id, i) => [id, 120 - i * 10]));
  return pts({ ...base, ...sobrescribir });
}

/** Mapa id -> importe de una lista de penalizaciones. */
export const mapa = (penalizaciones) => Object.fromEntries(penalizaciones.map((p) => [p.participanteId, p.importeCent]));

export function cargarFixtureHistorico() {
  const url = new URL('../fixtures/historico-2026-27.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8'));
}

/** Jornadas históricas J1–J15 importadas con el motor. */
export function jornadasHistoricas() {
  const fx = cargarFixtureHistorico();
  const plantilla = fx.participantes.map((p) => p.id);
  const jornadas = fx.jornadas.map((j) =>
    importarJornadaHistorica(
      {
        temporadaId: fx.temporada.id,
        numero: j.numero,
        penalizaciones: j.penalizaciones.map((p) => ({ participanteId: p.participanteId, importeCent: eurosACentimos(p.importe) })),
      },
      plantilla,
    ),
  );
  return { temporada: fx.temporada, plantilla, jornadas };
}

/** Generador pseudoaleatorio determinista (mulberry32). */
export function prng(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
