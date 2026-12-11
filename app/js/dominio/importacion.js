/**
 * Importación masiva de puntos pegados desde Excel o un CSV.
 * Formatos admitidos (con o sin cabecera en la primera fila, se detecta):
 *  - Jornadas en filas:       Jornada | Mario | Tato | ...      (una fila por jornada)
 *  - Participantes en filas:  Participante | J1 | J2 | ...      (una fila por participante)
 * Separador: tabulador (Excel), punto y coma o coma. Decimales con coma o punto ("12,5" o "12.5");
 * con separador coma, los decimales deben ir con punto. Una celda vacía es un dato que falta (nunca un cero).
 * Saldo negativo (D11): la celda lleva los puntos efectivos seguidos de «SN» («-4 SN», «0 SN»). La marca es un
 * estado, no un valor: sin ella, un 0 es una puntuación legítima.
 * @module dominio/importacion
 */
import { puntosACentesimas, centesimasAPuntos } from './puntos.js';
import { anadirPuntosAJornadaHistorica, publicarJornada, ORIGEN } from './jornadas.js';

/** Marca de saldo negativo en una celda importada (D11). */
export const MARCA_SALDO_NEGATIVO = 'SN';

const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

function separador(texto) {
  if (texto.includes('\t')) return '\t';
  if (texto.includes(';')) return ';';
  return ',';
}

/** Número de jornada de una etiqueta ("J12", "12", "Jornada 12") o null. */
export function numeroDeJornada(etiqueta) {
  const m = /^(?:j(?:ornada)?\s*)?(\d{1,2})$/.exec(normalizar(etiqueta));
  return m ? Number(m[1]) : null;
}

/**
 * Resuelve el nombre de una cabecera contra la plantilla (por nombre visible, id o iniciales, sin tildes).
 * @param {{ id: string, nombre: string, iniciales?: string }[]} participantes
 */
export function resolverParticipante(etiqueta, participantes) {
  const e = normalizar(etiqueta);
  if (!e) return null;
  const encontrados = participantes.filter((p) => [p.nombre, p.id, p.iniciales].some((x) => x && normalizar(x) === e));
  return encontrados.length === 1 ? encontrados[0].id : null;
}

/**
 * Lee una celda: puntos («38,5», «-3») o puntos con marca de saldo negativo («-4 SN»). null si no es válida.
 * @param {string} valor
 * @returns {{ puntos: number, saldoNegativo: boolean } | null}
 */
export function leerCelda(valor) {
  const m = /^(.*?)\s*(sn)?$/i.exec(String(valor ?? '').trim());
  const numero = m[1].trim();
  if (numero === '') return null;
  try {
    return { puntos: centesimasAPuntos(puntosACentesimas(numero)), saldoNegativo: m[2] !== undefined };
  } catch {
    return null;
  }
}

/**
 * Convierte el texto pegado en jornadas con puntos. No lanza: devuelve errores legibles por celda.
 * @param {string} texto
 * @param {{ id: string, nombre: string, iniciales?: string }[]} participantes plantilla de la temporada
 * @param {number} jornadasTotal
 * @returns {{ jornadas: { numero: number, puntuaciones: { participanteId: string, puntos: number, saldoNegativo?: true }[] }[], errores: string[] }}
 */
export function analizarPuntosPegados(texto, participantes, jornadasTotal) {
  const errores = [];
  const filas = String(texto ?? '').replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim() !== '');
  if (filas.length < 2) return { jornadas: [], errores: ['Pega al menos una fila de cabecera y una fila de datos.'] };
  const sep = separador(filas[0]);
  const celdas = filas.map((l) => l.split(sep).map((c) => c.trim()));
  const cabecera = celdas[0].slice(1);

  // ¿Qué hay en la cabecera: participantes o jornadas?
  const comoParticipantes = cabecera.map((c) => resolverParticipante(c, participantes));
  const comoJornadas = cabecera.map((c) => numeroDeJornada(c));
  const porParticipantes = comoParticipantes.filter(Boolean).length;
  const porJornadas = comoJornadas.filter(Boolean).length;
  if (porParticipantes === 0 && porJornadas === 0) {
    return { jornadas: [], errores: ['No se reconoce la cabecera: usa los nombres de los participantes o J1, J2…'] };
  }
  const participantesEnColumnas = porParticipantes >= porJornadas;
  const etiquetaFila = participantesEnColumnas ? numeroDeJornada : (c) => resolverParticipante(c, participantes);
  const etiquetaCol = participantesEnColumnas ? comoParticipantes : comoJornadas;
  cabecera.forEach((c, i) => {
    if (c && etiquetaCol[i] === null) errores.push(`Columna «${c}» no reconocida.`);
  });

  /** @type {Map<number, Map<string, { puntos: number, saldoNegativo: boolean }>>} */
  const datos = new Map();
  const poner = (numero, participanteId, valor, donde) => {
    if (numero < 1 || numero > jornadasTotal) { errores.push(`${donde}: la jornada ${numero} no existe.`); return; }
    if (valor === '') return; // falta el dato: se informará como incompleto
    const celda = leerCelda(valor);
    if (celda === null) {
      errores.push(`${donde}: «${valor}» no es un número válido (máx. 2 decimales; saldo negativo: «-4 SN»).`);
      return;
    }
    if (!datos.has(numero)) datos.set(numero, new Map());
    const j = datos.get(numero);
    if (j.has(participanteId)) { errores.push(`${donde}: dato repetido.`); return; }
    j.set(participanteId, celda);
  };
  for (const [f, fila] of celdas.slice(1).entries()) {
    const clave = etiquetaFila(fila[0]);
    if (clave === null) { errores.push(`Fila ${f + 2}: «${fila[0]}» no reconocida.`); continue; }
    etiquetaCol.forEach((col, i) => {
      if (col === null) return;
      const [numero, id] = participantesEnColumnas ? [clave, col] : [col, clave];
      const nombre = participantes.find((p) => p.id === id)?.nombre ?? id;
      poner(numero, id, fila[i + 1] ?? '', `J${numero} ${nombre}`);
    });
  }

  const jornadas = [...datos.entries()].sort(([a], [b]) => a - b).map(([numero, mapa]) => {
    const faltan = participantes.filter((p) => !mapa.has(p.id)).map((p) => p.nombre);
    if (faltan.length) errores.push(`J${numero}: faltan los puntos de ${faltan.join(', ')}.`);
    return {
      numero,
      puntuaciones: [...mapa].map(([participanteId, { puntos, saldoNegativo }]) =>
        (saldoNegativo ? { participanteId, puntos, saldoNegativo: true } : { participanteId, puntos })),
    };
  });
  return { jornadas: jornadas.filter((j) => j.puntuaciones.length === participantes.length), errores };
}

/**
 * Qué haría guardar cada jornada importada, sin tocar nada (vista previa).
 *  - histórica: se añaden los puntos y se CONSERVAN sus penalizaciones; se listan las discrepancias (D3).
 *  - pendiente o parcial: se publica (finaliza) con las penalizaciones calculadas; en una parcial se sustituyen los
 *    puntos provisionales (D13).
 *  - calculada ya publicada: se reedita (requiere confirmación); se muestran las penalizaciones nuevas.
 * @param {{ numero: number, puntuaciones: object[] }[]} importadas
 * @param {import('./jornadas.js').Jornada[]} jornadas de la temporada
 * @param {string[]} plantilla
 * @param {import('./regla.js').Regla} regla
 * @param {{ desactivados?: string[] }} [opciones]
 */
export function planificarImportacion(importadas, jornadas, plantilla, regla, { desactivados = [] } = {}) {
  return importadas.map(({ numero, puntuaciones }) => {
    const actual = jornadas.find((j) => j.numero === numero);
    try {
      if (actual?.origen === ORIGEN.HISTORICO) {
        const r = anadirPuntosAJornadaHistorica(actual, puntuaciones, plantilla, regla);
        return {
          numero, accion: 'puntos-historicos', jornada: r.jornada, discrepancias: r.discrepancias,
          sobrescribe: Array.isArray(actual.puntuaciones) && actual.puntuaciones.length > 0,
        };
      }
      const j = publicarJornada(actual, puntuaciones, plantilla, regla, { desactivados });
      // D13: finalizar una parcial sustituye sus puntos provisionales (sin duplicar).
      return { numero, accion: actual.estado === 'publicada' ? 'reeditar' : 'publicar', jornada: j, discrepancias: [], sobrescribe: actual.estado !== 'pendiente' };
    } catch (e) {
      return { numero, accion: 'error', error: e.message, discrepancias: [], sobrescribe: false };
    }
  });
}
