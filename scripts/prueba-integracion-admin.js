// Prueba de integración REAL del panel contra una pila local de Supabase (supabase start, solo en la CI).
// Usa el mismo cliente de Auth y de API que la web: contraseña, alta de TOTP, código TOTP calculado aquí
// (RFC 6238), escritura con aal1 rechazada, publicación y edición de jornadas, puntos históricos sin tocar
// penalizaciones, auditoría, usuario no administrador y cierre de sesión.
// Uso: node scripts/prueba-integracion-admin.js <estado.json de `supabase status -o json`>
// NUNCA contra el proyecto real: rechaza cualquier URL que no sea local.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import { crearAuth } from '../app/js/admin/auth.js';
import { crearApi } from '../app/js/admin/api.js';
import { cargarDesdeSupabase } from '../app/js/datos/fuente-supabase.js';
import { construirModelo } from '../app/js/datos/modelo.js';
import { publicarJornada, calcularPenalizaciones, anadirPuntosAJornadaHistorica, reglaDesdeTramos } from '../app/js/dominio/index.js';
import { argumentosPublicarJornada, argumentosPuntosHistoricos } from '../app/js/datos/mapeo.js';

const estado = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const url = estado.API_URL ?? estado.api_url;
const clavePublicable = estado.PUBLISHABLE_KEY ?? estado.ANON_KEY ?? estado.anon_key;
const servicio = estado.SECRET_KEY ?? estado.SERVICE_ROLE_KEY ?? estado.service_role_key;
assert.match(url, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/, 'solo contra Supabase local');
const conexion = { url, clavePublicable };

// ---------- TOTP (RFC 6238: SHA-1, 30 s, 6 cifras) ----------
function base32(s) {
  const alf = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of s.replace(/=+$/, '').toUpperCase()) bits += alf.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
}
function totp(secreto, t = Date.now()) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const hmac = createHmac('sha1', base32(secreto)).update(contador).digest();
  const o = hmac[hmac.length - 1] & 0xf;
  return String((hmac.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

const almacen = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const paso = (t) => console.log(`✓ ${t}`);

async function crearUsuario(email, password) {
  const r = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: servicio, Authorization: `Bearer ${servicio}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const u = await r.json();
  assert.ok(r.ok, `alta de ${email}: ${JSON.stringify(u)}`);
  return u.id;
}
const sql = (q) => execFileSync('docker', ['exec', 'supabase_db_mister158', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-tAc', q], { encoding: 'utf8' }).trim();
const rechaza = async (promesa, que) => {
  await assert.rejects(promesa, (e) => /permiso|Sin permiso/i.test(e.message) || e.codigo === '42501', que);
};

const CLAVE = `Prueba-${Date.now()}-x`; // contraseña efímera de la pila local, no es un secreto real
const idAdmin = await crearUsuario('admin@local.test', CLAVE);
const idOtro = await crearUsuario('otro@local.test', CLAVE);
sql(`insert into private.administradores (user_id) values ('${idAdmin}')`);
paso('usuarios locales creados; solo uno es administrador');

// ---------- Administrador ----------
const auth = crearAuth(conexion, { almacen: almacen() });
const api = crearApi(conexion, auth);
await auth.iniciar('admin@local.test', CLAVE);
assert.equal(auth.nivel(), 'aal1');
assert.equal(await api.rpc('es_administrador'), false);
paso('contraseña correcta → aal1 y sin permisos de escritura');

const datos = await cargarDesdeSupabase(conexion);
const m = construirModelo(datos);
const regla = reglaDesdeTramos(datos.temporada.reglaId, await api.leer(`tramos_penalizacion?select=posicion_desde_cola,importe_cent&temporada_id=eq.${datos.temporada.id}`), datos.temporada.redondeoMultiploCent);
// Puntos SINTÉTICOS (solo en esta pila local de pruebas).
const puntos = (base) => m.plantilla.map((id, i) => ({ participanteId: id, puntos: base - i * 3.25 }));
const j16 = publicarJornada(m.jornadas[15], puntos(80), m.plantilla, regla);
const argsJ16 = argumentosPublicarJornada(j16, calcularPenalizaciones(j16.puntuaciones, m.plantilla, regla).penalizaciones);
await rechaza(api.rpc('publicar_jornada', argsJ16), 'aal1 no publica');
paso('publicar con aal1 se rechaza');

const { verificados } = await auth.factores();
assert.equal(verificados.length, 0);
const alta = await auth.alta('Prueba CI');
assert.match(alta.qr, /^data:image\/svg\+xml/);
await assert.rejects(auth.verificar(alta.id, totp(alta.secreto) === '000000' ? '111111' : '000000'), /Código incorrecto|caducado/);
await auth.verificar(alta.id, totp(alta.secreto));
assert.equal(auth.nivel(), 'aal2');
assert.equal(await api.rpc('es_administrador'), true);
paso('alta de TOTP: código erróneo rechazado; código correcto → aal2 y administrador');

await api.rpc('publicar_jornada', argsJ16);
let tras = construirModelo(await cargarDesdeSupabase(conexion));
assert.equal(tras.jornadas[15].estado, 'publicada');
assert.equal(tras.jornadas[15].puntuaciones.length, 12);
assert.equal(tras.jornadas[15].penalizaciones.reduce((a, p) => a + p.importeCent, 0), 1400);
assert.equal(tras.eco.totales.penalizadoCent, 20995 + 1400);
assert.equal(tras.hayPuntos, true);
assert.equal(tras.general.filas[0].participanteId, m.plantilla[0]);
paso('J16 publicada: puntos, penalizaciones (14,00 €), bote y clasificación actualizados');

const j16b = publicarJornada(tras.jornadas[15], puntos(10).reverse().map((p, i) => ({ ...p, puntos: i })), m.plantilla, regla);
await api.rpc('publicar_jornada', argumentosPublicarJornada(j16b, calcularPenalizaciones(j16b.puntuaciones, m.plantilla, regla).penalizaciones));
tras = construirModelo(await cargarDesdeSupabase(conexion));
assert.deepEqual(tras.jornadas[15].penalizaciones.map((p) => p.importeCent).sort(), j16b.penalizaciones.map((p) => p.importeCent).sort());
paso('J16 reeditada');

const j1 = tras.jornadas[0];
const r1 = anadirPuntosAJornadaHistorica(j1, puntos(50), m.plantilla, regla);
await api.rpc('anadir_puntos_historicos', argumentosPuntosHistoricos(r1.jornada));
tras = construirModelo(await cargarDesdeSupabase(conexion));
assert.deepEqual(tras.jornadas[0].penalizaciones, j1.penalizaciones, 'J1 conserva el histórico');
assert.equal(tras.jornadas[0].puntuaciones.length, 12);
paso(`J1 histórica: puntos guardados, penalizaciones intactas (${r1.discrepancias.length} discrepancias informadas)`);

const auditoria = await api.rpc('leer_auditoria', { p_limite: 10 });
assert.ok(auditoria.length > 0 && auditoria.every((a) => a.tabla && a.accion));
paso('auditoría legible por el administrador');

await api.actualizar('participantes', 'id=eq.pepe', { nombre: 'Pepe', iniciales: 'PEP' }, 'el nombre');
paso('edición de nombre (fila afectada verificada)');

// ---------- Otro usuario (no administrador) con MFA ----------
const authOtro = crearAuth(conexion, { almacen: almacen() });
const apiOtro = crearApi(conexion, authOtro);
await authOtro.iniciar('otro@local.test', CLAVE);
const altaOtro = await authOtro.alta('Otro');
await authOtro.verificar(altaOtro.id, totp(altaOtro.secreto));
assert.equal(authOtro.nivel(), 'aal2');
assert.equal(await apiOtro.rpc('es_administrador'), false);
await rechaza(apiOtro.rpc('publicar_jornada', argsJ16), 'no admin no publica');
await rechaza(apiOtro.rpc('leer_auditoria', {}), 'no admin no lee auditoría');
await assert.rejects(apiOtro.actualizar('participantes', 'id=eq.pepe', { nombre: 'Hack' }, 'el nombre'), /No se ha guardado/);
paso('usuario con MFA pero no administrador: no publica, no lee auditoría y su UPDATE no cambia nada');

// ---------- Cierre de sesión ----------
await auth.cerrar();
assert.equal(auth.sesion(), null);
await auth.iniciar('admin@local.test', CLAVE);
assert.equal((await auth.factores()).verificados.length, 1);
assert.equal(auth.nivel(), 'aal1');
paso('cierre de sesión y nuevo acceso: vuelve a pedir el código (factor verificado, aal1)');
console.log('Integración del panel: todo correcto.');
