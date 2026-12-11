import { h, icono, cabecera } from '../dom.js';

// Acceso discreto al futuro panel (fase 5). Sin formulario: aquí no se piden ni se guardan credenciales.
export function vistaAdmin() {
  return h('section', { class: 'vista' },
    cabecera('Administración'),
    h('div', { class: 'tarjeta tarjeta-destacada admin' },
      h('span', { class: 'vacio-icono grande' }, icono('lock')),
      h('h2', null, 'Acceso restringido'),
      h('p', null, 'Solo para el administrador de la liga.'),
      h('a', { class: 'boton boton-sec', href: '#inicio' }, icono('chevron-left', 'ic ic-s'), 'Volver')));
}
