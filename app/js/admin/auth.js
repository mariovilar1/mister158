/**
 * Cliente mínimo de Supabase Auth (GoTrue) por REST, sin dependencias.
 * Inicio de sesión con contraseña, alta y verificación de TOTP (MFA), renovación y cierre de sesión.
 * La sesión (tokens, nunca la contraseña) vive en sessionStorage: se pierde al cerrar la pestaña.
 * @module admin/auth
 */

const CLAVE = 'm158-sesion';
const MARGEN_MS = 60_000; // se renueva el token si caduca en menos de un minuto

export class SesionCaducadaError extends Error {
  constructor() {
    super('La sesión ha caducado. Vuelve a entrar.');
    this.name = 'SesionCaducadaError';
  }
}

export class AuthError extends Error {
  constructor(mensaje, codigo, estado) {
    super(mensaje);
    this.name = 'AuthError';
    this.codigo = codigo;
    this.estado = estado;
  }
}

const MENSAJES = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  mfa_verification_failed: 'Código incorrecto o caducado. Prueba con el código actual de la app.',
  mfa_challenge_expired: 'El código ha caducado. Prueba con el código actual de la app.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
  over_email_send_rate_limit: 'Demasiados intentos. Espera unos minutos.',
  mfa_factor_name_conflict: 'Ya hay un dispositivo con ese nombre.',
  mfa_totp_enroll_not_enabled: 'El alta de TOTP no está activada en Supabase.',
  refresh_token_not_found: 'La sesión ha caducado. Vuelve a entrar.',
  session_not_found: 'La sesión ha caducado. Vuelve a entrar.',
  user_banned: 'Esta cuenta está bloqueada.',
};

/** Claims del JWT (solo para decidir qué pantalla mostrar; la seguridad la impone la base de datos). */
export function leerJwt(token) {
  try {
    const parte = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(parte.padEnd(parte.length + ((4 - (parte.length % 4)) % 4), '='));
    return JSON.parse(decodeURIComponent(Array.from(json, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join('')));
  } catch {
    return {};
  }
}

/**
 * @param {{ url: string, clavePublicable: string }} conexion
 * @param {{ pedir?: typeof fetch, almacen?: Storage, ahora?: () => number }} [deps]
 */
export function crearAuth({ url, clavePublicable }, { pedir = fetch, almacen = sessionStorage, ahora = () => Date.now() } = {}) {
  const base = `${url}/auth/v1`;

  const guardar = (s) => {
    const sesion = {
      accessToken: s.access_token,
      refreshToken: s.refresh_token,
      caducaEn: s.expires_at ? s.expires_at * 1000 : ahora() + (s.expires_in ?? 3600) * 1000,
      usuario: { id: s.user?.id, email: s.user?.email },
    };
    almacen.setItem(CLAVE, JSON.stringify(sesion));
    return sesion;
  };
  const leer = () => {
    try { return JSON.parse(almacen.getItem(CLAVE)); } catch { return null; }
  };
  const borrar = () => almacen.removeItem(CLAVE);
  let aviso = null;
  const caducar = () => { borrar(); aviso = 'La sesión ha caducado. Vuelve a entrar.'; return new SesionCaducadaError(); };

  async function llamar(ruta, { metodo = 'POST', cuerpo, token } = {}) {
    const resp = await pedir(`${base}${ruta}`, {
      method: metodo,
      headers: {
        apikey: clavePublicable,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    const texto = await resp.text();
    const datos = texto ? JSON.parse(texto) : {};
    if (!resp.ok) {
      const codigo = datos.error_code ?? datos.code ?? datos.error ?? 'desconocido';
      const mensaje = MENSAJES[codigo] ?? (resp.status === 429 ? MENSAJES.over_request_rate_limit : 'No se ha podido completar la operación.');
      throw new AuthError(mensaje, codigo, resp.status);
    }
    return datos;
  }

  /** Token de acceso válido; renueva si está a punto de caducar. */
  async function token() {
    const s = leer();
    if (!s?.accessToken) throw new SesionCaducadaError();
    if (s.caducaEn - ahora() > MARGEN_MS) return s.accessToken;
    return (await renovar()).accessToken;
  }

  async function renovar() {
    const s = leer();
    if (!s?.refreshToken) throw new SesionCaducadaError();
    try {
      return guardar(await llamar('/token?grant_type=refresh_token', { cuerpo: { refresh_token: s.refreshToken } }));
    } catch (e) {
      if (e instanceof AuthError && e.estado < 500) throw caducar();
      throw e;
    }
  }

  return {
    sesion: leer,
    /** Nivel de la sesión: 'aal1' (contraseña) o 'aal2' (con TOTP). */
    nivel() {
      const s = leer();
      return s ? (leerJwt(s.accessToken).aal ?? 'aal1') : null;
    },
    async iniciar(email, password) {
      borrar();
      aviso = null;
      return guardar(await llamar('/token?grant_type=password', { cuerpo: { email, password } }));
    },
    /** Factores TOTP del usuario: { verificados, sinVerificar }. */
    async factores() {
      const u = await llamar('/user', { metodo: 'GET', token: await token() });
      const totp = (u.factors ?? []).filter((f) => f.factor_type === 'totp');
      return { verificados: totp.filter((f) => f.status === 'verified'), sinVerificar: totp.filter((f) => f.status !== 'verified') };
    },
    /** Alta de un dispositivo TOTP. Borra antes los intentos de alta sin terminar. */
    async alta(nombre) {
      const { sinVerificar } = await this.factores();
      for (const f of sinVerificar) await llamar(`/factors/${encodeURIComponent(f.id)}`, { metodo: 'DELETE', token: await token() });
      const f = await llamar('/factors', { cuerpo: { factor_type: 'totp', friendly_name: nombre, issuer: 'MISTER 158' }, token: await token() });
      const svg = f.totp.qr_code;
      return {
        id: f.id,
        qr: svg.startsWith('data:') ? svg : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        secreto: f.totp.secret,
      };
    },
    /** Verifica un código TOTP y sube la sesión a aal2. */
    async verificar(factorId, codigo) {
      const limpio = String(codigo).replace(/\s/g, '');
      if (!/^\d{6}$/.test(limpio)) throw new AuthError('El código tiene 6 cifras.', 'formato', 400);
      const id = encodeURIComponent(factorId);
      const reto = await llamar(`/factors/${id}/challenge`, { token: await token() });
      return guardar(await llamar(`/factors/${id}/verify`, { cuerpo: { challenge_id: reto.id, code: limpio }, token: await token() }));
    },
    token,
    renovar,
    /** Cierra la sesión en el servidor (si se puede) y siempre en el navegador. */
    async cerrar() {
      const s = leer();
      borrar();
      if (s?.accessToken) {
        try { await llamar('/logout?scope=local', { token: s.accessToken }); } catch { /* la sesión local ya no existe */ }
      }
    },
    /** Da la sesión por caducada (p. ej. el servidor rechaza el token). */
    caducar,
    /** Mensaje pendiente para la pantalla de acceso (se muestra una vez). */
    tomarAviso() { const a = aviso; aviso = null; return a; },
  };
}
