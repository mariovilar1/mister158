// Comprobación de humo contra el proyecto REAL de Supabase con la clave publicable (rol anon).
// Solo lecturas, más dos intentos que DEBEN ser rechazados (escritura y esquema privado).
// La escritura usa un cuerpo inválido a propósito (importe 0, participante inexistente): aunque
// la seguridad fallara, la base de datos no aceptaría la fila.
// Uso: node scripts/comprobar-supabase.js
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { CONFIG } from '../app/js/config.js';
import { cargarDesdeSupabase } from '../app/js/datos/fuente-supabase.js';
import { construirModelo } from '../app/js/datos/modelo.js';
import { eurosACentimos } from '../app/js/dominio/index.js';

const { url, clavePublicable } = CONFIG.supabase;
assert.match(clavePublicable, /^sb_publishable_/, 'en el cliente solo puede haber una clave publicable');
const cab = { apikey: clavePublicable, Accept: 'application/json' };

const m = construirModelo(await cargarDesdeSupabase(CONFIG.supabase));
assert.equal(m.jornadas.length, m.temporada.jornadasTotal);
assert.ok(m.participantes.length >= 4);
console.log(`Temporada ${m.temporada.nombre}: ${m.publicadas}/${m.temporada.jornadasTotal} jornadas, ${m.participantes.length} participantes, penalizado ${m.eco.totales.penalizadoCent} céntimos`);

// D3: el histórico publicado en la base de datos coincide con el fixture, céntimo a céntimo.
const fx = JSON.parse(readFileSync(new URL('../tests/fixtures/historico-2026-27.json', import.meta.url), 'utf8'));
if (m.temporada.id === fx.temporada.id) {
  for (const jf of fx.jornadas) {
    const jb = m.jornadas.find((j) => j.numero === jf.numero);
    assert.equal(jb.estado, 'publicada', `J${jf.numero} publicada`);
    const esperado = Object.fromEntries(jf.penalizaciones.map((p) => [p.participanteId, eurosACentimos(p.importe)]));
    const real = Object.fromEntries(jb.penalizaciones.map((p) => [p.participanteId, p.importeCent]));
    assert.deepEqual(real, esperado, `J${jf.numero} igual que el histórico`);
  }
  console.log(`Histórico J1–J${fx.jornadas.length}: idéntico al fixture`);
}

// Escritura anónima: debe rechazarse por permisos (401/403), no por validación.
const escritura = await fetch(`${url}/rest/v1/pagos`, {
  method: 'POST',
  headers: { ...cab, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
  body: JSON.stringify({ temporada_id: '0000-00', participante_id: 'no-existe', importe_cent: 0 }),
});
assert.ok([401, 403].includes(escritura.status), `escritura anónima rechazada por permisos (recibido ${escritura.status})`);

// Esquema privado: no expuesto por la API.
const privado = await fetch(`${url}/rest/v1/administradores?select=*`, { headers: { ...cab, 'Accept-Profile': 'private' } });
assert.ok(privado.status >= 400, `esquema privado no accesible (recibido ${privado.status})`);
console.log(`Escritura anónima: ${escritura.status}. Esquema privado: ${privado.status}. Correcto.`);
