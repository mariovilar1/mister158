-- Fase 5: funciones del panel (es_administrador, leer_auditoria, crear_temporada) y flujos de edición.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- Usuarios de prueba (dentro de la transacción).
insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin05@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'otro05@example.test');
insert into private.administradores (user_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

-- ---------- Privilegios ----------
select ok(not has_function_privilege('anon', 'public.es_administrador()', 'EXECUTE'), 'anon no ejecuta es_administrador');
select ok(not has_function_privilege('anon', 'public.leer_auditoria(integer, bigint)', 'EXECUTE'), 'anon no ejecuta leer_auditoria');
select ok(not has_function_privilege('anon', 'public.crear_temporada(text, text, smallint, jsonb)', 'EXECUTE'), 'anon no ejecuta crear_temporada');
select ok(not has_function_privilege('anon', 'private.leer_auditoria_admin(integer, bigint)', 'EXECUTE'), 'anon no ejecuta la función privada de auditoría');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef),
  0, 'sigue sin haber SECURITY DEFINER en public');

-- ---------- No administrador con MFA ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated","aal":"aal2"}', true);
select is(public.es_administrador(), false, 'otro usuario no es administrador');
select throws_ok($$ select * from public.leer_auditoria() $$, '42501', null, 'otro usuario no lee la auditoría');
select throws_ok($$ select public.crear_temporada('2027-28', '2027/28', 38::smallint, '[]') $$, '42501', null, 'otro usuario no crea temporadas');
reset role;

-- ---------- Administrador sin MFA ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated","aal":"aal1"}', true);
select is(public.es_administrador(), false, 'admin con aal1 no es administrador efectivo');
select throws_ok($$ select * from public.leer_auditoria() $$, '42501', null, 'admin aal1 no lee la auditoría');
select throws_ok($$ select public.anadir_puntos_historicos('2026-27', 1::smallint, '[]') $$, '42501', null, 'admin aal1 no añade puntos');
reset role;

-- ---------- Administrador con MFA ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated","aal":"aal2"}', true);
select is(public.es_administrador(), true, 'admin con aal2 es administrador');

-- Puntos históricos de J1 (sintéticos, solo en esta transacción): las penalizaciones no cambian (D3).
select lives_ok($$ select public.anadir_puntos_historicos('2026-27', 1::smallint,
  (select jsonb_agg(jsonb_build_object('participante_id', participante_id, 'puntos', 10 + rn))
     from (select participante_id, row_number() over (order by participante_id) rn
             from public.temporada_participantes where temporada_id = '2026-27') s)) $$, 'admin añade puntos a J1 histórica');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada = 1), 12, 'J1 tiene 12 puntuaciones');
select is((select sum(importe_cent)::int from public.penalizaciones where temporada_id = '2026-27' and jornada = 1), 1400, 'J1 conserva sus 14,00 €');
select throws_ok($$ select public.publicar_jornada('2026-27', 1::smallint, '[]', '[]', 'v1') $$, 'P0001', null, 'J1 histórica no se recalcula');

-- Publicar J16 y reeditarla.
select lives_ok($$ select public.publicar_jornada('2026-27', 16::smallint,
  (select jsonb_agg(jsonb_build_object('participante_id', participante_id, 'puntos', 50 - rn))
     from (select participante_id, row_number() over (order by participante_id) rn
             from public.temporada_participantes where temporada_id = '2026-27') s),
  '[{"participante_id":"tato","importe_cent":500},{"participante_id":"rober","importe_cent":400},{"participante_id":"mateo","importe_cent":300},{"participante_id":"pepe","importe_cent":200}]',
  'v1-cola-5-4-3-2-redondeo-abajo-0,05') $$, 'admin publica J16');
select lives_ok($$ select public.publicar_jornada('2026-27', 16::smallint,
  (select jsonb_agg(jsonb_build_object('participante_id', participante_id, 'puntos', 7)) from public.temporada_participantes where temporada_id = '2026-27'),
  '[]', 'v1-cola-5-4-3-2-redondeo-abajo-0,05') $$, 'admin reedita J16');
select is((select count(*)::int from public.penalizaciones where temporada_id = '2026-27' and jornada = 16), 0, 'la reedición sustituye las penalizaciones');

-- Auditoría desde el panel.
select ok((select count(*) from public.leer_auditoria(200)) > 0, 'admin lee la auditoría');
select ok((select bool_and(tabla in ('puntuaciones', 'penalizaciones', 'jornadas', 'participantes', 'temporadas',
  'temporada_participantes', 'tramos_penalizacion', 'pagos', 'notas_pago')) from public.leer_auditoria(5)), 'filas de auditoría con tabla conocida');
select ok((select count(*) from public.leer_auditoria(500)) <= 200 and (select count(*) from public.leer_auditoria(1)) = 1, 'el límite se respeta (1 a 200 filas)');

-- Nueva temporada: bloqueada mientras haya una activa.
select throws_ok($$ select public.crear_temporada('2027-28', '2027/28', 38::smallint,
  '[{"id":"mario","nombre":"Mario","iniciales":"MAR"},{"id":"tato","nombre":"Tato","iniciales":"TAT"},{"id":"rober","nombre":"Rober","iniciales":"ROB"},{"id":"pablo","nombre":"Pablo","iniciales":"PAB"}]') $$,
  'P0001', 'temporada_activa: cierra la temporada en curso antes de crear otra', 'no se crea una temporada con otra activa');
reset role;

-- Simula el cierre (como postgres, sin pasar por la validación) para probar la creación.
set constraints all immediate;
alter table public.temporadas disable trigger temporadas_validar;
update public.temporadas set estado = 'cerrada', cerrada_en = now(), campeon_id = 'mario' where id = '2026-27';
alter table public.temporadas enable trigger temporadas_validar;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated","aal":"aal2"}', true);
select lives_ok($$ select public.crear_temporada('2027-28', '2027/28', 38::smallint,
  '[{"id":"mario","nombre":"Mario","iniciales":"MAR"},{"id":"tato","nombre":"Tato","iniciales":"TAT"},{"id":"rober","nombre":"Rober","iniciales":"ROB"},{"id":"pablo","nombre":"Pablo","iniciales":"PAB"},{"id":"nuevo","nombre":"Nuevo","iniciales":"NUE"}]') $$,
  'admin crea la temporada siguiente con la temporada anterior cerrada');
reset role;
select is(
  (select array[(select count(*) from public.temporada_participantes where temporada_id = '2027-28'),
                (select count(*) from public.jornadas where temporada_id = '2027-28' and estado = 'pendiente'),
                (select sum(importe_cent) from public.tramos_penalizacion where temporada_id = '2027-28')]::bigint[]),
  array[5, 38, 1400]::bigint[], 'plantilla, 38 jornadas pendientes y tramos copiados');

select * from finish();
rollback;
