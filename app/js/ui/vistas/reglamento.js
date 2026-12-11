import { h, icono, euros, chip, cabecera } from '../dom.js';

// Texto para los participantes del reglamento aprobado (docs/REGLAMENTO.md, fuente de verdad).
// Los importes salen de la regla del motor, no se escriben a mano.
export function vistaReglamento(m) {
  const [ultimo, penultimo, ante, cuarto] = m.regla.tramosCent;
  const regla = (n, titulo, ...cuerpo) => h('article', { class: 'regla' },
    h('span', { class: 'regla-n', 'aria-hidden': 'true' }, String(n)),
    h('div', null, h('h2', null, titulo), ...cuerpo));
  return h('section', { class: 'vista' },
    cabecera('Reglamento', `Temporada ${m.temporada.nombre} · 12 participantes · ${m.temporada.jornadasTotal} jornadas · Mister Fantasy (Sofascore)`),
    h('div', { class: 'reglas' },
      regla(1, 'Penalizaciones por jornada',
        h('ol', { class: 'tramos' },
          [['Último', ultimo], ['Penúltimo', penultimo], ['Antepenúltimo', ante], ['Cuarto por la cola', cuarto]].map(([t, c]) =>
            h('li', null, h('span', null, t), h('b', null, euros(c))))),
        h('p', null, `El resto no paga. Una jornada reparte como máximo ${euros(m.maxJornadaCent)}.`)),
      regla(2, 'Empates en una jornada',
        h('p', null, 'Se suman las penalizaciones de todas las posiciones que ocupan los empatados, incluidas las que no pagan, y se reparten a partes iguales.'),
        h('ul', { class: 'ejemplos' },
          h('li', null, 'Empate en las dos últimas: (5 + 4) / 2 = ', h('b', null, '4,50 €'), ' cada uno.'),
          h('li', null, 'Empate en 4.º y 5.º por la cola: (2 + 0) / 2 = ', h('b', null, '1,00 €'), ' cada uno.'))),
      regla(3, 'Redondeo',
        h('p', null, 'Si el reparto no es exacto, cada parte se redondea hacia abajo al múltiplo de 0,05 €. El sobrante no se asigna a nadie.'),
        h('p', { class: 'ejemplo-destacado' }, 'J12: triple empate en 3.º, 4.º y 5.º por la cola → (3 + 2 + 0) / 3 = 1,666… → ', h('b', null, '1,65 €'), ' cada uno.')),
      regla(4, 'Histórico',
        h('p', null, 'Las penalizaciones de las jornadas 1 a 15 se conservan tal como se publicaron, aunque más adelante se añadan sus puntos. Si el cálculo no coincide, manda el histórico y la aplicación lo señala.')),
      regla(5, 'Campeón y exención',
        h('p', null, 'El campeón de la clasificación general al final de la temporada queda exento de todas sus penalizaciones. No se redistribuyen entre los demás. El líder provisional no está exento.'),
        h('p', null, 'Desempate de la clasificación general: ', chip('Pendiente de decidir (D2)', 'chip-aviso'), ' Con empate en cabeza al final, no se asigna campeón ni se cierra la temporada.')),
      regla(6, 'Puntos',
        h('p', null, 'Se usan los puntos de Mister Fantasy, con hasta dos decimales y valores negativos. Hay empate cuando los puntos son exactamente iguales.')),
      regla(7, 'Participantes',
        h('p', null, 'La plantilla es fija durante la temporada. Excepcionalmente se puede desactivar a un participante sin borrar nada de su histórico, y sin consecuencias automáticas.'),
        h('p', null, 'Regla de reparto si falta alguien: ', chip('Pendiente de decidir (D8)', 'chip-aviso'), ' Mientras tanto no se publican jornadas nuevas con alguien desactivado.')),
      regla(8, 'Pagos y bote',
        h('p', null, 'Se paga al final de la temporada y todo se destina a la cena del grupo.'),
        h('dl', { class: 'definiciones' },
          [['Penalizaciones acumuladas', 'Suma de las jornadas publicadas'], ['Exención', 'Lo que se condona al campeón (al cierre)'],
            ['Importe exigible', 'Acumulado − exención'], ['Pagos realizados', 'Lo que registra el administrador'],
            ['Dinero pendiente', 'Exigible − pagado'], ['Presupuesto para la cena', 'Total cobrado']].map(([t, d]) =>
            h('div', null, h('dt', null, t), h('dd', null, d)))))),
    h('p', { class: 'nota' }, icono('info', 'ic ic-s'), 'Reglas aprobadas por la liga. Cualquier cambio queda registrado.'));
}
