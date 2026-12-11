// Genera un bloque SQL de verificación para el proyecto Supabase REAL que no deja ningún cambio:
// todo ocurre dentro de un DO que termina con RAISE EXCEPTION (rollback garantizado) y cuyo mensaje
// contiene el informe en JSON. Comprueba permisos por rol y la importación del histórico J1–J15.
// Uso: node scripts/generar-verificacion-remota.js <uuid-admin> > /tmp/verificacion.sql
import { readFileSync } from 'node:fs';
import { eurosACentimos } from '../app/js/dominio/index.js';

const admin = process.argv[2];
if (!/^[0-9a-f-]{36}$/.test(admin ?? '')) throw new Error('Indica el UUID del administrador');
const fx = JSON.parse(readFileSync(new URL('../tests/fixtures/historico-2026-27.json', import.meta.url), 'utf8'));
const lit = (v) => `'${String(v).replaceAll("'", "''")}'`;
const temporada = '1900-01'; // temporada ficticia aislada; todo se revierte
const claims = (o) => `perform set_config('request.jwt.claims', ${lit(JSON.stringify(o))}, true);`;
const intento = (clave, sql) => `
  begin ${sql}; r := r || jsonb_build_object(${lit(clave)}, 'PERMITIDO');
  exception when others then r := r || jsonb_build_object(${lit(clave)}, sqlstate); end;`;

const imports = fx.jornadas.map((j) => {
  const pen = j.penalizaciones.map((p) => ({ participante_id: p.participanteId, importe_cent: eurosACentimos(p.importe) }));
  return `perform public.importar_jornada_historica(${lit(temporada)}, ${j.numero}::smallint, ${lit(JSON.stringify(pen))}::jsonb);`;
}).join('\n  ');

const sql = `do $verif$
declare
  r jsonb := '{}'::jsonb;
begin
  -- Datos de prueba aislados (como postgres): temporada ficticia ${temporada}
  insert into public.participantes (id, nombre, iniciales)
    select v.id, v.nombre, upper(left(v.nombre, 2)) from (values ${fx.participantes.map((p) => `(${lit(p.id)}, ${lit(p.nombre)})`).join(', ')}) v(id, nombre)
    on conflict do nothing;
  insert into public.temporadas (id, nombre, jornadas_total, regla_id) values (${lit(temporada)}, 'VERIFICACION', 38, 'v1');
  insert into public.temporada_participantes (temporada_id, participante_id) select ${lit(temporada)}, id from public.participantes;
  insert into public.tramos_penalizacion values (${lit(temporada)}, 1, 500), (${lit(temporada)}, 2, 400), (${lit(temporada)}, 3, 300), (${lit(temporada)}, 4, 200);

  -- anon
  perform set_config('role', 'anon', true);
  ${claims({ role: 'anon' })}
  r := r || jsonb_build_object('anon_lee_participantes', (select count(*) from public.participantes));
  ${intento('anon_insert', `insert into public.participantes (id, nombre, iniciales) values ('x1', 'X1', 'X')`)}
  ${intento('anon_rpc', `perform public.importar_jornada_historica(${lit(temporada)}, 1::smallint, '[{"participante_id":"mario","importe_cent":500}]')`)}
  ${intento('anon_lee_auditoria', `perform count(*) from private.auditoria`)}
  ${intento('anon_lee_administradores', `perform count(*) from private.administradores`)}
  perform set_config('role', 'postgres', true);

  -- autenticado ajeno con aal2
  perform set_config('role', 'authenticated', true);
  ${claims({ sub: '00000000-0000-0000-0000-000000000001', role: 'authenticated', aal: 'aal2' })}
  r := r || jsonb_build_object('ajeno_es_admin', (select private.es_admin()));
  ${intento('ajeno_insert', `insert into public.participantes (id, nombre, iniciales) values ('x2', 'X2', 'X')`)}
  perform set_config('role', 'postgres', true);

  -- administrador sin MFA
  perform set_config('role', 'authenticated', true);
  ${claims({ sub: admin, role: 'authenticated', aal: 'aal1' })}
  r := r || jsonb_build_object('admin_aal1_es_admin', (select private.es_admin()));
  ${intento('admin_aal1_insert', `insert into public.participantes (id, nombre, iniciales) values ('x3', 'X3', 'X')`)}
  ${intento('admin_aal1_rpc', `perform public.importar_jornada_historica(${lit(temporada)}, 1::smallint, '[{"participante_id":"mario","importe_cent":500}]')`)}
  perform set_config('role', 'postgres', true);

  -- administrador con MFA: importa el histórico real J1–J15 en la temporada ficticia
  perform set_config('role', 'authenticated', true);
  ${claims({ sub: admin, role: 'authenticated', aal: 'aal2' })}
  r := r || jsonb_build_object('admin_aal2_es_admin', (select private.es_admin()));
  ${imports}
  ${intento('admin_aal2_lee_auditoria', `perform count(*) from private.auditoria`)}
  perform set_config('role', 'postgres', true);

  -- Resultados del histórico (leídos como anon, como lo verá la web)
  perform set_config('role', 'anon', true);
  r := r || jsonb_build_object('bote_cent', (select penalizado_cent from public.v_bote where temporada_id = ${lit(temporada)}));
  r := r || jsonb_build_object('acumulados', (select jsonb_object_agg(participante_id, penalizado_cent) from public.v_economia where temporada_id = ${lit(temporada)}));
  r := r || jsonb_build_object('j12_cent', (select sum(importe_cent) from public.penalizaciones where temporada_id = ${lit(temporada)} and jornada = 12));
  r := r || jsonb_build_object('puntuaciones', (select count(*) from public.puntuaciones where temporada_id = ${lit(temporada)}));
  perform set_config('role', 'postgres', true);
  r := r || jsonb_build_object('auditoria_filas_admin', (select count(*) from private.auditoria where usuario = ${lit(admin)}::uuid));

  raise exception 'VERIFICACION_REVERTIDA %', r;
end
$verif$;`;
process.stdout.write(sql);
