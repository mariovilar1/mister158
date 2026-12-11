-- D13: jornadas parciales. Datos sintéticos sobre la temporada real 2026-27, solo dentro de la transacción.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

insert into auth.users (id, email) values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'admin07@example.test');
insert into private.administradores (user_id) values ('dddddddd-dddd-dddd-dddd-dddddddddddd');

-- Puntos de toda la plantilla: base + posición alfabética (determinista).
create function pg_temp.pts(base int, sn text default null) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('participante_id', participante_id, 'puntos', base + rn,
                                      'saldo_negativo', participante_id = coalesce(sn, '')))
    from (select participante_id, row_number() over (order by participante_id) rn
            from public.temporada_participantes where temporada_id = '2026-27') s
$$;
grant execute on function pg_temp.pts(int, text) to authenticated, anon;

select has_function('public', 'guardar_jornada_parcial', array['text', 'smallint', 'jsonb'], 'existe guardar_jornada_parcial');
select ok(not has_function_privilege('anon', 'public.guardar_jornada_parcial(text, smallint, jsonb)', 'EXECUTE'), 'anon no la ejecuta');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef),
  0, 'sigue sin haber SECURITY DEFINER en public');
select is((select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0, 'RLS activo en todas las tablas');

-- Permisos: anon, otro usuario con aal2 y el admin con aal1 no escriben.
set local role anon;
select throws_ok($$ select public.guardar_jornada_parcial('2026-27', 23::smallint, pg_temp.pts(1)) $$, '42501', null, 'anon no guarda parciales');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000007","role":"authenticated","aal":"aal2"}', true);
select throws_ok($$ select public.guardar_jornada_parcial('2026-27', 23::smallint, pg_temp.pts(1)) $$, '42501', null, 'otro usuario con aal2 no guarda parciales');
select set_config('request.jwt.claims', '{"sub":"dddddddd-dddd-dddd-dddd-dddddddddddd","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$ select public.guardar_jornada_parcial('2026-27', 23::smallint, pg_temp.pts(1)) $$, '42501', null, 'el admin sin MFA no guarda parciales');

-- Admin con MFA: dos jornadas parciales a la vez (J23 y J30).
select set_config('request.jwt.claims', '{"sub":"dddddddd-dddd-dddd-dddd-dddddddddddd","role":"authenticated","aal":"aal2"}', true);
select lives_ok($$ select public.guardar_jornada_parcial('2026-27', 23::smallint, pg_temp.pts(10)) $$, 'J23 parcial');
select lives_ok($$ select public.guardar_jornada_parcial('2026-27', 30::smallint, pg_temp.pts(0, 'tato')) $$, 'J30 parcial a la vez, con un saldo negativo');
select is((select array_agg(numero order by numero)::int[] from public.jornadas where temporada_id = '2026-27' and estado = 'parcial'),
  array[23, 30], 'hay dos jornadas parciales');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada in (23, 30)), 24, '12 puntos en cada parcial');
select is((select count(*)::int from public.penalizaciones where temporada_id = '2026-27' and jornada in (23, 30)), 0, 'las parciales no tienen penalizaciones');
select is((select saldo_negativo from public.puntuaciones where temporada_id = '2026-27' and jornada = 30 and participante_id = 'tato'), true, 'el saldo negativo se guarda en una parcial');
select is((select origen from public.jornadas where temporada_id = '2026-27' and numero = 23), null, 'una parcial no tiene origen');
select is((select publicada_en from public.jornadas where temporada_id = '2026-27' and numero = 23), null, 'ni fecha de publicación');

-- Corrección de Mister: se sustituyen los puntos provisionales, sin duplicar.
select lives_ok($$ select public.guardar_jornada_parcial('2026-27', 23::smallint, pg_temp.pts(20)) $$, 'actualizar J23 parcial');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada = 23), 12, 'sigue con 12 puntos');
select is((select puntos from public.puntuaciones where temporada_id = '2026-27' and jornada = 23 and participante_id = 'adri'), 21.00::numeric, 'con los valores corregidos');

-- Validaciones.
select throws_ok($$ select public.guardar_jornada_parcial('2026-27', 24::smallint, (select jsonb_agg(e) from jsonb_array_elements(pg_temp.pts(1)) e where e ->> 'participante_id' <> 'adri')) $$,
  'P0001', null, 'faltan participantes: se rechaza');
select throws_ok($$ select public.guardar_jornada_parcial('2026-27', 1::smallint, pg_temp.pts(1)) $$, 'P0001', null, 'una histórica no puede ser parcial');
select throws_ok($$ insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent) values ('2026-27', 23, 'adri', 500) $$,
  'P0001', null, 'una parcial no admite penalizaciones');
select throws_ok($$ update public.jornadas set estado = 'pendiente' where temporada_id = '2026-27' and numero = 23 $$,
  'P0001', null, 'una parcial con puntos no vuelve a pendiente');
select throws_ok($$ insert into public.puntuaciones (temporada_id, jornada, participante_id, puntos) values ('2026-27', 25, 'adri', 1) $$,
  'P0001', null, 'una pendiente sigue sin admitir puntos');

-- Finalizar J23: los puntos definitivos sustituyen a los provisionales; J30 sigue parcial.
select lives_ok($$ select public.publicar_jornada('2026-27', 23::smallint, pg_temp.pts(30),
  '[{"participante_id":"adri","importe_cent":500,"posicion_desde":12,"posicion_hasta":12}]', 'v1-cola-5-4-3-2-redondeo-abajo-0,05') $$, 'finalizar J23');
select is((select estado from public.jornadas where temporada_id = '2026-27' and numero = 23), 'publicada', 'J23 finalizada');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada = 23), 12, 'J23 con 12 puntos, sin duplicados');
select is((select puntos from public.puntuaciones where temporada_id = '2026-27' and jornada = 23 and participante_id = 'adri'), 31.00::numeric, 'con los definitivos');
select throws_ok($$ select public.guardar_jornada_parcial('2026-27', 23::smallint, pg_temp.pts(1)) $$, 'P0001', null, 'una finalizada no vuelve a parcial');
select is((select estado from public.jornadas where temporada_id = '2026-27' and numero = 30), 'parcial', 'J30 sigue parcial');
reset role;

-- Economía y cierre: la parcial no cuenta en el bote ni permite cerrar.
set local role anon;
select is((select penalizado_cent::int from public.v_bote where temporada_id = '2026-27'), 20995 + 500, 'el bote solo suma la J23 finalizada');
reset role;
select throws_ok($$ update public.temporadas set estado = 'cerrada', cerrada_en = now() where id = '2026-27' $$,
  'P0001', null, 'no se cierra la temporada con jornadas parciales');

-- Auditoría: las operaciones de parciales quedan registradas con el administrador.
select ok((select count(*) from private.auditoria where tabla = 'puntuaciones' and usuario = 'dddddddd-dddd-dddd-dddd-dddddddddddd') >= 48,
  'las altas y bajas de puntos parciales se auditan');
select ok(exists (select 1 from private.auditoria where tabla = 'jornadas' and fila_nueva ->> 'estado' = 'parcial'
                  and usuario = 'dddddddd-dddd-dddd-dddd-dddddddddddd'), 'el cambio a parcial se audita');

select * from finish();
rollback;
