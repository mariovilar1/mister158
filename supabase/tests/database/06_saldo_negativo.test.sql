-- D11: estado de saldo negativo en las puntuaciones. Datos sintéticos, solo dentro de la transacción.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'admin06@example.test');
insert into private.administradores (user_id) values ('cccccccc-cccc-cccc-cccc-cccccccccccc');

select has_column('public', 'puntuaciones', 'saldo_negativo', 'puntuaciones tiene saldo_negativo');
select col_not_null('public', 'puntuaciones', 'saldo_negativo', 'saldo_negativo no admite NULL');
select col_default_is('public', 'puntuaciones', 'saldo_negativo', 'false', 'por defecto, false');
select ok(not has_function_privilege('anon', 'private.saldo_negativo_valido(jsonb)', 'EXECUTE'), 'anon no ejecuta la validación privada');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef),
  0, 'sigue sin haber SECURITY DEFINER en public');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated","aal":"aal2"}', true);

-- J16: mario con saldo negativo (puntos efectivos -4); el resto sin la clave (compatibilidad: false).
select lives_ok($$ select public.publicar_jornada('2026-27', 16::smallint,
  (select jsonb_agg(case when participante_id = 'mario'
            then jsonb_build_object('participante_id', participante_id, 'puntos', '-4.00', 'saldo_negativo', true)
            else jsonb_build_object('participante_id', participante_id, 'puntos', 50 - rn) end)
     from (select participante_id, row_number() over (order by participante_id) rn
             from public.temporada_participantes where temporada_id = '2026-27') s),
  '[{"participante_id":"mario","importe_cent":500,"posicion_desde":12,"posicion_hasta":12}]',
  'v1-cola-5-4-3-2-redondeo-abajo-0,05') $$, 'publica una jornada con saldo negativo');
select is((select saldo_negativo from public.puntuaciones where temporada_id = '2026-27' and jornada = 16 and participante_id = 'mario'),
  true, 'se guarda el estado de saldo negativo');
select is((select puntos from public.puntuaciones where temporada_id = '2026-27' and jornada = 16 and participante_id = 'mario'),
  -4.00::numeric, 'se guardan los puntos efectivos');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada = 16 and not saldo_negativo),
  11, 'sin la clave, saldo_negativo es false');
select throws_ok($$ select public.publicar_jornada('2026-27', 17::smallint,
  (select jsonb_agg(jsonb_build_object('participante_id', participante_id, 'puntos', 1, 'saldo_negativo', 'si'))
     from public.temporada_participantes where temporada_id = '2026-27'),
  '[]', 'v1-cola-5-4-3-2-redondeo-abajo-0,05') $$, 'P0001', null, 'saldo_negativo no booleano se rechaza');

-- Histórica J1: el estado se guarda y las penalizaciones originales no cambian (D3).
select lives_ok($$ select public.anadir_puntos_historicos('2026-27', 1::smallint,
  (select jsonb_agg(jsonb_build_object('participante_id', participante_id, 'puntos', 0, 'saldo_negativo', participante_id = 'adri'))
     from public.temporada_participantes where temporada_id = '2026-27')) $$, 'añade puntos históricos con saldo negativo');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada = 1 and saldo_negativo),
  1, 'un 0 con saldo negativo y once 0 legítimos se distinguen');
select is((select sum(importe_cent)::int from public.penalizaciones where temporada_id = '2026-27' and jornada = 1), 1400, 'J1 conserva sus 14,00 €');
reset role;

set local role anon;
select is((select count(*)::int from public.puntuaciones where saldo_negativo), 2, 'anon lee el estado (dato público como los puntos)');
reset role;

select * from finish();
rollback;
