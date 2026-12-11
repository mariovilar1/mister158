// Simulador con estado de Supabase (Auth + PostgREST) para las pruebas de interfaz del panel.
// Imita lo esencial: tokens con aal, TOTP (código válido fijo), RLS (escritura solo admin con aal2) y las RPC.
// La seguridad REAL se prueba en pgTAP y en la prueba de integración con Supabase local (CI).
import { filasDesdeFixture, responderConsulta } from '../fixtures/filas-supabase.js';
import { CONFIG } from '../../app/js/config.js';
import { FIXTURE } from './ayudas.js';

export const CODIGO_OK = '123456';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}.firma`;
const leer = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

export class Simulador {
  constructor({ admin = true, factorVerificado = false, expiraEn = 3600 } = {}) {
    this.filas = filasDesdeFixture(FIXTURE);
    this.usuario = { id: 'u-admin', email: 'mario@example.test', password: 'clave-de-prueba', admin };
    this.factores = factorVerificado ? [{ id: 'f1', factor_type: 'totp', status: 'verified', friendly_name: 'Movil' }] : [];
    this.expiraEn = expiraEn;
    this.rpc = [];
    this.escrituras = [];
    this.tokensValidos = new Set();
    this.refrescos = new Map();
  }

  sesion(aal) {
    const ahora = Math.floor(Date.now() / 1000);
    const access = jwt({ sub: this.usuario.id, role: 'authenticated', aal, exp: ahora + this.expiraEn, n: Math.random() });
    const refresh = `r-${Math.random().toString(36).slice(2)}`;
    this.tokensValidos.add(access);
    this.refrescos.set(refresh, aal);
    return { access_token: access, refresh_token: refresh, expires_in: this.expiraEn, expires_at: ahora + this.expiraEn, token_type: 'bearer', user: { id: this.usuario.id, email: this.usuario.email } };
  }

  claims(req) {
    const a = req.headers().authorization;
    if (!a?.startsWith('Bearer ')) return null;
    const token = a.slice(7);
    if (!this.tokensValidos.has(token)) return { caducado: true };
    const c = leer(token);
    return c.exp * 1000 < Date.now() ? { caducado: true } : c;
  }

  esAdmin(c) { return c && !c.caducado && c.aal === 'aal2' && this.usuario.admin; }

  /** Invalida todas las sesiones (simula caducidad). */
  caducar() { this.tokensValidos.clear(); this.refrescos.clear(); }

  async manejar(route) {
    const req = route.request();
    const url = new URL(req.url());
    const ruta = url.pathname + url.search;
    const cuerpo = req.postData() ? JSON.parse(req.postData()) : null;
    const json = (status, body) => route.fulfill({ status, json: body });
    const auth = '/auth/v1';
    const rest = '/rest/v1/';

    if (url.pathname.startsWith(auth)) {
      const p = url.pathname.slice(auth.length);
      if (p === '/token' && url.searchParams.get('grant_type') === 'password') {
        if (cuerpo.email !== this.usuario.email || cuerpo.password !== this.usuario.password) return json(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
        return json(200, this.sesion('aal1'));
      }
      if (p === '/token' && url.searchParams.get('grant_type') === 'refresh_token') {
        const aal = this.refrescos.get(cuerpo.refresh_token);
        if (!aal) return json(400, { error_code: 'refresh_token_not_found' });
        this.refrescos.delete(cuerpo.refresh_token);
        return json(200, this.sesion(aal));
      }
      const c = this.claims(req);
      if (!c || c.caducado) return json(401, { error_code: 'session_not_found' });
      if (p === '/user' && req.method() === 'GET') return json(200, { id: this.usuario.id, email: this.usuario.email, factors: this.factores });
      if (p === '/factors' && req.method() === 'POST') {
        const f = { id: `f${this.factores.length + 1}`, factor_type: 'totp', status: 'unverified', friendly_name: cuerpo.friendly_name };
        this.factores.push(f);
        return json(200, { id: f.id, type: 'totp', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>', secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/x' } });
      }
      const fm = /^\/factors\/([^/]+)(?:\/(challenge|verify))?$/.exec(p);
      if (fm) {
        const f = this.factores.find((x) => x.id === fm[1]);
        if (!f) return json(404, { error_code: 'mfa_factor_not_found' });
        if (req.method() === 'DELETE') { this.factores = this.factores.filter((x) => x !== f); return json(200, { id: f.id }); }
        if (fm[2] === 'challenge') return json(200, { id: `ch-${f.id}`, type: 'totp', expires_at: Date.now() / 1000 + 300 });
        if (fm[2] === 'verify') {
          if (cuerpo.code !== CODIGO_OK) return json(422, { error_code: 'mfa_verification_failed' });
          f.status = 'verified';
          return json(200, this.sesion('aal2'));
        }
      }
      if (p === '/logout') { this.caducar(); return route.fulfill({ status: 204, body: '' }); }
      return json(404, {});
    }

    if (url.pathname.startsWith(rest)) {
      const destino = ruta.slice(rest.length);
      const metodo = req.method();
      if (metodo === 'GET') {
        const { cuerpo: r } = responderConsulta(this.filas, destino);
        return r ? json(200, r) : json(404, { message: `sin simular: ${destino}` });
      }
      const c = this.claims(req);
      if (c?.caducado) return json(401, { code: 'PGRST301', message: 'JWT expired' });
      if (destino === 'rpc/es_administrador') return json(200, this.esAdmin(c));
      this.escrituras.push({ destino, metodo, cuerpo, cabeceras: req.headers() });
      if (!this.esAdmin(c)) return json(403, { code: '42501', message: 'permission denied' });
      if (destino === 'rpc/publicar_jornada') return json(200, this.publicar(cuerpo));
      if (destino === 'rpc/anadir_puntos_historicos') return json(200, this.puntosHistoricos(cuerpo));
      if (destino === 'rpc/guardar_jornada_parcial') return json(200, this.parcial(cuerpo));
      if (destino === 'rpc/leer_auditoria') return json(200, [{ id: 9, fecha: '2026-12-11T13:11:44Z', tabla: 'jornadas', accion: 'UPDATE', fila_anterior: { numero: 16, estado: 'pendiente' }, fila_nueva: { numero: 16, estado: 'publicada', temporada_id: '2026-27' }, rol: 'authenticated' }]);
      if (destino.startsWith('participantes?') && metodo === 'PATCH') {
        const id = new URLSearchParams(destino.split('?')[1]).get('id').replace('eq.', '');
        const f = this.filas.plantilla.find((x) => x.participante_id === id);
        f.participantes = { ...f.participantes, ...cuerpo };
        return json(200, [{ id, ...cuerpo }]);
      }
      if (destino.startsWith('temporada_participantes?') && metodo === 'PATCH') {
        const id = new URLSearchParams(destino.split('?')[1]).get('participante_id').replace('eq.', '');
        const f = this.filas.plantilla.find((x) => x.participante_id === id);
        f.activo = cuerpo.activo;
        return json(200, [{ participante_id: id, ...cuerpo }]);
      }
      return json(404, { message: `sin simular: ${metodo} ${destino}` });
    }
    return route.continue();
  }

  publicar({ p_temporada: t, p_numero: n, p_puntuaciones: pts, p_penalizaciones: pen }) {
    const j = this.filas.jornadas.find((x) => x.numero === n);
    if (j.origen === 'historico') throw new Error('histórica');
    Object.assign(j, { estado: 'publicada', origen: 'calculado', regla_id: 'v1' });
    this.filas.puntuaciones = this.filas.puntuaciones.filter((x) => x.jornada !== n)
      .concat(pts.map((p) => ({ temporada_id: t, jornada: n, participante_id: p.participante_id, puntos: p.puntos, saldo_negativo: p.saldo_negativo === true })));
    this.filas.penalizaciones = this.filas.penalizaciones.filter((x) => x.jornada !== n)
      .concat(pen.map((p) => ({ temporada_id: t, jornada: n, participante_id: p.participante_id, importe_cent: p.importe_cent })));
    return null;
  }

  parcial({ p_temporada: t, p_numero: n, p_puntuaciones: pts }) {
    const j = this.filas.jornadas.find((x) => x.numero === n);
    if (j.origen === 'historico' || j.estado === 'publicada') throw new Error('no admite parcial');
    Object.assign(j, { estado: 'parcial', origen: null, regla_id: null });
    this.filas.puntuaciones = this.filas.puntuaciones.filter((x) => x.jornada !== n)
      .concat(pts.map((p) => ({ temporada_id: t, jornada: n, participante_id: p.participante_id, puntos: p.puntos, saldo_negativo: p.saldo_negativo === true })));
    return null;
  }

  puntosHistoricos({ p_temporada: t, p_numero: n, p_puntuaciones: pts }) {
    this.filas.puntuaciones = this.filas.puntuaciones.filter((x) => x.jornada !== n)
      .concat(pts.map((p) => ({ temporada_id: t, jornada: n, participante_id: p.participante_id, puntos: p.puntos, saldo_negativo: p.saldo_negativo === true })));
    return null;
  }
}

/** Conecta el simulador a la página. Bloquea cualquier otra petición externa. */
export async function conectar(page, sim, { tema = 'oscuro' } = {}) {
  const registro = { errores: [], externas: [] };
  // Las respuestas 4xx simuladas (contraseña o código erróneos) generan avisos de red del navegador: no son errores de la web.
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().startsWith('Failed to load resource')) registro.errores.push(m.text()); });
  page.on('pageerror', (e) => registro.errores.push(String(e)));
  await page.addInitScript((t) => localStorage.setItem('m158-tema', t), tema);
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(CONFIG.supabase.url)) return sim.manejar(route);
    if (u.startsWith('http://127.0.0.1:')) return route.continue();
    registro.externas.push(u);
    return route.abort();
  });
  return registro;
}
