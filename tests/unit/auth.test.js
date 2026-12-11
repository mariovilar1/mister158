import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearAuth, leerJwt, SesionCaducadaError } from '../../app/js/admin/auth.js';

const CON = { url: 'https://x.supabase.co', clavePublicable: 'sb_publishable_x' };
const jwt = (c) => `h.${Buffer.from(JSON.stringify(c)).toString('base64url')}.f`;
const almacen = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
const resp = (status, body) => ({ ok: status < 300, status, text: async () => JSON.stringify(body) });

test('leerJwt extrae aal y tolera tokens corruptos', () => {
  assert.equal(leerJwt(jwt({ aal: 'aal2', nombre: 'Míster' })).nombre, 'Míster');
  assert.deepEqual(leerJwt('basura'), {});
});

test('inicio de sesión: guarda tokens (nunca la contraseña) y envía solo apikey', async () => {
  const llamadas = [];
  const al = almacen();
  const auth = crearAuth(CON, { almacen: al, pedir: async (url, op) => { llamadas.push({ url, op }); return resp(200, { access_token: jwt({ aal: 'aal1' }), refresh_token: 'r1', expires_in: 3600, user: { id: 'u', email: 'a@b.c' } }); } });
  await auth.iniciar('a@b.c', 'secreta');
  assert.equal(auth.nivel(), 'aal1');
  assert.ok(!JSON.stringify([...al.m.values()]).includes('secreta'));
  assert.equal(llamadas[0].op.headers.apikey, CON.clavePublicable);
  assert.equal(llamadas[0].op.headers.Authorization, undefined);
  assert.match(llamadas[0].url, /\/auth\/v1\/token\?grant_type=password$/);
});

test('renueva el token cuando está a punto de caducar', async () => {
  let ahora = 1_000_000;
  const al = almacen();
  const pedir = async (url, op) => {
    if (url.includes('grant_type=password')) return resp(200, { access_token: 'viejo', refresh_token: 'r1', expires_in: 3600 });
    assert.equal(JSON.parse(op.body).refresh_token, 'r1');
    return resp(200, { access_token: 'nuevo', refresh_token: 'r2', expires_in: 3600 });
  };
  const auth = crearAuth(CON, { almacen: al, pedir, ahora: () => ahora });
  await auth.iniciar('a@b.c', 'x');
  assert.equal(await auth.token(), 'viejo');
  ahora += 3_570_000; // quedan 30 s
  assert.equal(await auth.token(), 'nuevo');
});

test('si la renovación falla, la sesión caduca, se borra y se avisa una vez', async () => {
  let ahora = 0;
  const al = almacen();
  const pedir = async (url) => (url.includes('password') ? resp(200, { access_token: 't', refresh_token: 'r', expires_in: 60 }) : resp(400, { error_code: 'refresh_token_not_found' }));
  const auth = crearAuth(CON, { almacen: al, pedir, ahora: () => ahora });
  await auth.iniciar('a@b.c', 'x');
  ahora = 120_000;
  await assert.rejects(auth.token(), SesionCaducadaError);
  assert.equal(auth.sesion(), null);
  assert.match(auth.tomarAviso(), /caducado/);
  assert.equal(auth.tomarAviso(), null);
});

test('errores de Supabase Auth en español y validación del código TOTP', async () => {
  const auth = crearAuth(CON, { almacen: almacen(), pedir: async () => resp(400, { error_code: 'invalid_credentials' }) });
  await assert.rejects(auth.iniciar('a@b.c', 'x'), /Correo o contraseña incorrectos/);
  await assert.rejects(auth.verificar('f1', '12ab56'), /6 cifras/);
});
