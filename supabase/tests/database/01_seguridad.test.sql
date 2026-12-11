-- Seguridad: RLS, privilegios, lectura pública y escritura solo para el administrador con MFA.
begin;
create extension if not exists pgtap with schema extensions;
select plan(51);
-- Estas pruebas parten de un esquema vacío: se retiran los datos reales cargados por migración
-- solo dentro de esta transacción (el ROLLBACK final los restaura).
alter table public.temporada_participantes disable trigger plantilla_validar;
delete from public.penalizaciones;
delete from public.puntuaciones;
delete from public.pagos;
delete from public.jornadas;
delete from public.tramos_penalizacion;
delete from public.temporada_participantes;
delete from public.temporadas;
delete from public.participantes;
set constraints all immediate; -- vacía los eventos diferidos de los DELETE
alter table public.temporada_participantes enable trigger plantilla_validar;
set constraints all deferred; -- vuelve al modo por defecto (ambas restricciones son initially deferred)
delete from private.auditoria;

-- ---------- Datos de partida (como postgres) ----------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'admin@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'otro@example.test');
insert into private.administradores (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.participantes (id, nombre, iniciales) values
  ('ana', 'Ana', 'A'), ('bea', 'Bea', 'B'), ('carla', 'Carla', 'C'), ('dani', 'Dani', 'D'), ('eva', 'Eva', 'E');
insert into public.temporadas (id, nombre, jornadas_total, regla_id) values ('2026-27', '2026/27', 38, 'v1');
insert into public.temporada_participantes (temporada_id, participante_id)
  select '2026-27', id from public.participantes;
insert into public.tramos_penalizacion values ('2026-27', 1, 500), ('2026-27', 2, 400), ('2026-27', 3, 300), ('2026-27', 4, 200);

-- ---------- Estructura ----------
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private') and c.relkind = 'r' and not c.relrowsecurity),
  0, 'RLS activado en todas las tablas de public y private');
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
      and not coalesce(c.reloptions @> array['security_invoker=on'], false)
      and not coalesce(c.reloptions @> array['security_invoker=true'], false)),
  0, 'Todas las vistas de public son security_invoker');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef),
  0, 'Ninguna función SECURITY DEFINER en el esquema expuesto');
select ok(
  (select bool_and(coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false))
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')),
  'Todas las funciones propias fijan search_path');
select ok(not has_schema_privilege('anon', 'private', 'USAGE'), 'anon no tiene USAGE sobre private');
select ok(not has_table_privilege('authenticated', 'private.administradores', 'SELECT'), 'authenticated no lee administradores');
select ok(not has_table_privilege('authenticated', 'private.auditoria', 'SELECT'), 'authenticated no lee la auditoría');
select ok(not has_function_privilege('anon', 'private.es_admin()', 'EXECUTE'), 'anon no ejecuta es_admin');
select ok(not has_function_privilege('anon', 'public.publicar_jornada(text, smallint, jsonb, jsonb, text)', 'EXECUTE'), 'anon no ejecuta publicar_jornada');
select ok(not has_function_privilege('anon', 'public.importar_jornada_historica(text, smallint, jsonb)', 'EXECUTE'), 'anon no ejecuta importar_jornada_historica');
select ok(not has_function_privilege('anon', 'public.anadir_puntos_historicos(text, smallint, jsonb)', 'EXECUTE'), 'anon no ejecuta anadir_puntos_historicos');
select is(
  (select count(*)::int from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public' and privilege_type <> 'SELECT'),
  0, 'anon solo tiene SELECT en public');
select is(
  (select count(*)::int from information_schema.role_table_grants
    where grantee in ('anon', 'authenticated') and table_schema = 'public' and privilege_type = 'TRUNCATE'),
  0, 'Nadie de la API tiene TRUNCATE');

-- ---------- Anónimo: lee, no escribe ----------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from public.participantes), 5, 'anon lee participantes');
select is((select count(*)::int from public.v_economia), 5, 'anon lee la economía');
select lives_ok($$ select * from public.v_bote $$, 'anon lee el bote');
select throws_ok($$ insert into public.participantes (id, nombre, iniciales) values ('x', 'X', 'X') $$, '42501', null, 'anon no inserta participantes');
select throws_ok($$ update public.temporadas set nombre = 'hack' $$, '42501', null, 'anon no actualiza temporadas');
select throws_ok($$ delete from public.tramos_penalizacion $$, '42501', null, 'anon no borra tramos');
select throws_ok($$ insert into public.jornadas (temporada_id, numero) values ('2026-27', 1) $$, '42501', null, 'anon no crea jornadas');
select throws_ok($$ insert into public.pagos (temporada_id, participante_id, importe_cent) values ('2026-27', 'ana', 100) $$, '42501', null, 'anon no registra pagos');
select throws_ok($$ select public.importar_jornada_historica('2026-27', 1::smallint, '[{"participante_id":"ana","importe_cent":500}]') $$, '42501', null, 'anon no importa histórico');
select throws_ok($$ select * from private.auditoria $$, '42501', null, 'anon no lee la auditoría');
select throws_ok($$ select * from private.administradores $$, '42501', null, 'anon no lee administradores');
reset role;

-- ---------- Autenticado que NO es administrador (incluso con MFA) ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
select is((select private.es_admin()), false, 'un usuario no administrador no es admin');
select is((select count(*)::int from public.participantes), 5, 'autenticado lee participantes');
select throws_ok($$ insert into public.participantes (id, nombre, iniciales) values ('x', 'X', 'X') $$, '42501', null, 'no admin no inserta (RLS)');
select throws_ok($$ select public.importar_jornada_historica('2026-27', 1::smallint, '[{"participante_id":"ana","importe_cent":500}]') $$, '42501', null, 'no admin no importa histórico');
select throws_ok($$ select * from private.auditoria $$, '42501', null, 'no admin no lee la auditoría');
update public.participantes set nombre = 'Hackeado' where id = 'ana';
delete from public.tramos_penalizacion;
reset role;
select is((select nombre from public.participantes where id = 'ana'), 'Ana', 'el UPDATE del no admin no cambia nada');
select is((select count(*)::int from public.tramos_penalizacion), 4, 'el DELETE del no admin no borra nada');

-- ---------- Administrador SIN MFA (aal1) ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
select is((select private.es_admin()), false, 'admin sin MFA no es admin efectivo');
select throws_ok($$ insert into public.participantes (id, nombre, iniciales) values ('x', 'X', 'X') $$, '42501', null, 'admin aal1 no inserta');
select throws_ok($$ select public.importar_jornada_historica('2026-27', 1::smallint, '[{"participante_id":"ana","importe_cent":500}]') $$, '42501', null, 'admin aal1 no importa histórico');
update public.participantes set nombre = 'SinMFA' where id = 'ana';
reset role;
select is((select nombre from public.participantes where id = 'ana'), 'Ana', 'el UPDATE del admin sin MFA no cambia nada');

-- JWT sin claim aal = aal1.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select private.es_admin()), false, 'admin sin claim aal no es admin efectivo');
reset role;

-- Usuario anónimo de Supabase Auth con aal2 forjado no cuela.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2","is_anonymous":true}', true);
select is((select private.es_admin()), false, 'una sesión is_anonymous nunca es admin');
reset role;

-- ---------- Administrador CON MFA (aal2) ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
select is((select private.es_admin()), true, 'admin con MFA es admin efectivo');
select lives_ok($$ insert into public.participantes (id, nombre, iniciales) values ('fede', 'Fede', 'F') $$, 'admin aal2 inserta participantes');
select lives_ok($$ update public.participantes set nombre = 'Ana M.' where id = 'ana' $$, 'admin aal2 actualiza');
select lives_ok($$ select public.importar_jornada_historica('2026-27', 1::smallint, '[{"participante_id":"ana","importe_cent":500},{"participante_id":"bea","importe_cent":400}]') $$, 'admin aal2 importa histórico');
select lives_ok($$ select public.publicar_jornada('2026-27', 2::smallint,
  '[{"participante_id":"ana","puntos":10},{"participante_id":"bea","puntos":20.5},{"participante_id":"carla","puntos":30},{"participante_id":"dani","puntos":-4},{"participante_id":"eva","puntos":50}]',
  '[{"participante_id":"dani","importe_cent":500,"posicion_desde":5,"posicion_hasta":5},{"participante_id":"ana","importe_cent":400,"posicion_desde":4,"posicion_hasta":4}]',
  'v1') $$, 'admin aal2 publica una jornada');
select throws_ok($$ select * from private.auditoria $$, '42501', null, 'ni el admin lee la auditoría por la API (solo panel)');
select lives_ok($$ select * from private.notas_pago $$, 'admin aal2 accede a notas de pago');
reset role;

select is((select nombre from public.participantes where id = 'ana'), 'Ana M.', 'el cambio del admin se aplicó');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada = 2), 5, 'J2 guardó 5 puntuaciones');
select is((select puntos from public.puntuaciones where jornada = 2 and participante_id = 'bea'), 20.5::numeric, 'los decimales se guardan exactos');

-- ---------- Auditoría ----------
select ok((select count(*) from private.auditoria where tabla = 'participantes' and accion = 'UPDATE'
             and usuario = '11111111-1111-1111-1111-111111111111') >= 1, 'la auditoría registra el UPDATE del admin con su usuario');
select ok((select count(*) from private.auditoria where tabla = 'penalizaciones') >= 4, 'la auditoría registra las penalizaciones');
select ok((select fila_anterior ->> 'nombre' from private.auditoria where tabla = 'participantes' and accion = 'UPDATE' order by id desc limit 1) = 'Ana',
  'la auditoría conserva la fila anterior');
select is((select count(*)::int from private.auditoria where usuario = '22222222-2222-2222-2222-222222222222'), 0,
  'los intentos fallidos del no admin no dejan cambios');

select * from finish();
rollback;
