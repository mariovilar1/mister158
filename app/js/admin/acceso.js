/**
 * Pantallas de acceso: contraseña, alta de TOTP (primera vez) y código TOTP.
 * Las comprobaciones reales las hace Supabase (Auth + RLS); aquí solo se guía el flujo.
 * @module admin/acceso
 */
import { h, icono, cabecera } from '../ui/dom.js';
import { campo, aviso, ejecutar } from './ui.js';

const tarjeta = (...hijos) => h('section', { class: 'vista' }, cabecera('Administración'),
  h('div', { class: 'tarjeta tarjeta-destacada acceso' }, ...hijos));

const entradaCodigo = () => h('input', {
  name: 'codigo', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9 ]*', maxlength: '7', required: true,
  class: 'entrada entrada-codigo',
});

/** Correo y contraseña. */
export function pantallaLogin(ctx, siguiente, mensaje) {
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'username', required: true, class: 'entrada' });
  const clave = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true, class: 'entrada' });
  const salida = h('div', { 'aria-live': 'polite' }, mensaje ? aviso('info', mensaje) : null);
  const boton = h('button', { type: 'submit', class: 'boton' }, icono('lock', 'ic ic-s'), 'Entrar');
  const form = h('form', {
    class: 'formulario', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!email.value || !clave.value) { salida.replaceChildren(aviso('error', 'Escribe el correo y la contraseña.')); return; }
      ejecutar(boton, salida, async () => {
        await ctx.auth.iniciar(email.value.trim(), clave.value);
        clave.value = ''; // la contraseña no se conserva en ningún sitio
        siguiente();
      });
    },
  }, campo('Correo', email), campo('Contraseña', clave), boton, salida);
  return tarjeta(h('span', { class: 'vacio-icono grande' }, icono('lock')), h('h2', null, 'Acceso del administrador'), form);
}

/** Código TOTP de un dispositivo ya dado de alta. */
export function pantallaCodigo(ctx, factor, siguiente) {
  const codigo = entradaCodigo();
  const salida = h('div', { 'aria-live': 'polite' });
  const boton = h('button', { type: 'submit', class: 'boton' }, icono('shield-check', 'ic ic-s'), 'Verificar');
  const form = h('form', {
    class: 'formulario', novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      ejecutar(boton, salida, async () => { await ctx.auth.verificar(factor.id, codigo.value); siguiente(); });
    },
  }, campo('Código de la app de autenticación', codigo), boton, salida);
  return tarjeta(h('span', { class: 'vacio-icono grande' }, icono('smartphone')), h('h2', null, 'Verificación en dos pasos'), form, botonSalir(ctx, siguiente));
}

/** Alta del primer dispositivo TOTP: QR + clave manual + código de comprobación. */
export function pantallaAlta(ctx, siguiente, { titulo = 'Configura la verificación en dos pasos', volver } = {}) {
  const zona = h('div', { class: 'alta-totp' }, h('p', { class: 'tenue' }, 'Preparando el código QR…'));
  const salida = h('div', { 'aria-live': 'polite' });
  const contenedor = tarjeta(h('span', { class: 'vacio-icono grande' }, icono('key-round')), h('h2', null, titulo), zona, salida,
    volver ?? botonSalir(ctx, siguiente));
  (async () => {
    try {
      const alta = await ctx.auth.alta(`MISTER 158 ${new Date().toISOString().slice(0, 10)}`);
      const codigo = entradaCodigo();
      const boton = h('button', { type: 'submit', class: 'boton' }, icono('check', 'ic ic-s'), 'Activar');
      zona.replaceChildren(
        h('ol', { class: 'pasos' },
          h('li', null, 'Abre tu app de autenticación (Google Authenticator, Microsoft Authenticator, 1Password…).'),
          h('li', null, 'Escanea el código QR o escribe la clave.'),
          h('li', null, 'Escribe el código de 6 cifras que aparece en la app.')),
        h('img', { class: 'qr', src: alta.qr, alt: 'Código QR para la app de autenticación', width: '200', height: '200' }),
        h('p', { class: 'clave-manual' }, 'Clave: ', h('code', null, alta.secreto)),
        h('form', {
          class: 'formulario', novalidate: true,
          onsubmit: (e) => {
            e.preventDefault();
            ejecutar(boton, salida, async () => { await ctx.auth.verificar(alta.id, codigo.value); siguiente(); });
          },
        }, campo('Código de comprobación', codigo), boton));
    } catch (e) {
      zona.replaceChildren(aviso('error', e.message));
    }
  })();
  return contenedor;
}

export function pantallaSinPermiso(ctx, siguiente) {
  return tarjeta(h('span', { class: 'vacio-icono grande' }, icono('user-x')), h('h2', null, 'Sin permisos'),
    h('p', null, 'Esta cuenta no es la del administrador de la liga.'), botonSalir(ctx, siguiente));
}

export function botonSalir(ctx, siguiente) {
  return h('button', {
    type: 'button', class: 'boton boton-sec',
    onclick: async () => { await ctx.auth.cerrar(); siguiente(); },
  }, icono('log-out', 'ic ic-s'), 'Cerrar sesión');
}
