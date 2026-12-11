import { h, icono, chip, cabecera } from '../dom.js';

// Acceso discreto al futuro panel. Sin formulario: no se piden ni se guardan credenciales en el prototipo.
export function vistaAdmin() {
  const funciones = [
    ['shield-check', 'Acceso protegido', 'Supabase Auth con segundo factor (TOTP) obligatorio para escribir.', 'Fase 5'],
    ['list-ordered', 'Introducir los puntos de la jornada', 'Los 12 puntos, vista previa de penalizaciones y empates, y publicación.', 'Fase 5'],
    ['calendar-days', 'Editar jornadas anteriores', 'Corrección auditada; el histórico J1–J15 se conserva.', 'Fase 5'],
    ['users', 'Gestionar participantes', 'Alta en nuevas temporadas y desactivación sin borrar el histórico.', 'Fase 5'],
    ['trophy', 'Gestionar temporadas', 'Nueva temporada y cierre con asignación del campeón.', 'Fase 6'],
    ['wallet', 'Registrar pagos', 'Al cierre de la temporada.', 'Fase 6'],
    ['download', 'Exportar datos', 'Copia de los datos de la liga.', 'Fase 6'],
  ];
  return h('section', { class: 'vista' },
    cabecera('Administración', 'Acceso reservado al administrador de la liga'),
    h('div', { class: 'tarjeta tarjeta-destacada admin' },
      h('span', { class: 'vacio-icono grande' }, icono('lock')),
      h('h2', null, 'Panel en preparación'),
      h('p', null, 'El panel de administración tendrá un acceso separado con usuario, contraseña y segundo factor. Los participantes no necesitan cuenta: la web es de solo lectura.'),
      h('ul', { class: 'admin-lista' }, funciones.map(([ic, t, d, fase]) => h('li', null,
        h('span', { class: 'acceso-ic' }, icono(ic)),
        h('div', null, h('b', null, t), h('p', null, d)),
        chip(fase, 'chip-neutro')))),
      h('a', { class: 'boton boton-sec', href: '#inicio' }, icono('chevron-left', 'ic ic-s'), 'Volver al inicio')));
}
