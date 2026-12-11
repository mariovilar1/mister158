-- GENERADO por scripts/generar-carga-temporada.js. No editar a mano.
-- Verifica la carga real de la temporada aplicada por migración (sin datos de prueba previos).
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

-- Estructura de la temporada
select results_eq($$ select id, nombre, iniciales from public.participantes order by id $$, $$ values ('adri', 'Adri', 'ADR'), ('alex', 'Alex', 'ALE'), ('becerra', 'Becerra', 'BEC'), ('david', 'David', 'DAV'), ('jaco', 'Jaco', 'JAC'), ('mario', 'Mario', 'MAR'), ('mateo', 'Mateo', 'MAT'), ('pablo', 'Pablo', 'PAB'), ('pedro', 'Pedro', 'PED'), ('pepe', 'Pepe', 'PEP'), ('rober', 'Rober', 'ROB'), ('tato', 'Tato', 'TAT') $$, 'los 12 participantes reales, y ninguno más');
select results_eq($$ select nombre, jornadas_total::int, estado, regla_id, redondeo_multiplo_cent::int, campeon_id, cerrada_en from public.temporadas $$, $$ values ('2026/27', 38, 'activa', 'v1-cola-5-4-3-2-redondeo-abajo-0,05', 5, null::text, null::timestamptz) $$, 'una sola temporada 2026/27, activa, de 38 jornadas y sin campeón');
select is((select count(*)::int from public.temporada_participantes where temporada_id = '2026-27' and activo), 12, 'plantilla de 12, todos activos (D8 sin activar)');
select results_eq($$ select posicion_desde_cola::int, importe_cent from public.tramos_penalizacion where temporada_id = '2026-27' order by 1 $$, $$ values (1, 500), (2, 400), (3, 300), (4, 200) $$, 'tramos 5/4/3/2 €');
select results_eq($$ select numero::int from public.jornadas where temporada_id = '2026-27' and estado = 'publicada' and origen = 'historico' and regla_id is null order by 1 $$, $$ select generate_series(1, 15) $$, 'J1–J15 publicadas como históricas');
select results_eq($$ select numero::int from public.jornadas where temporada_id = '2026-27' and estado = 'pendiente' and origen is null and publicada_en is null order by 1 $$, $$ select generate_series(16, 38) $$, 'J16–J38 pendientes');
select is((select count(*)::int from public.jornadas where temporada_id = '2026-27'), 38, 'exactamente 38 jornadas');

-- Penalizaciones: importes originales, sin duplicados
select results_eq($$ select jornada::int, participante_id, importe_cent, posicion_desde, posicion_hasta from public.penalizaciones order by 1, 2 $$, $$ values (1, 'adri', 500, null::smallint, null::smallint), (1, 'jaco', 200, null::smallint, null::smallint), (1, 'pablo', 350, null::smallint, null::smallint), (1, 'tato', 350, null::smallint, null::smallint), (2, 'jaco', 400, null::smallint, null::smallint), (2, 'mario', 200, null::smallint, null::smallint), (2, 'pablo', 300, null::smallint, null::smallint), (2, 'pepe', 500, null::smallint, null::smallint), (3, 'alex', 350, null::smallint, null::smallint), (3, 'mario', 200, null::smallint, null::smallint), (3, 'pablo', 350, null::smallint, null::smallint), (3, 'tato', 500, null::smallint, null::smallint), (4, 'adri', 300, null::smallint, null::smallint), (4, 'mateo', 200, null::smallint, null::smallint), (4, 'pepe', 450, null::smallint, null::smallint), (4, 'tato', 450, null::smallint, null::smallint), (5, 'adri', 250, null::smallint, null::smallint), (5, 'jaco', 500, null::smallint, null::smallint), (5, 'pedro', 400, null::smallint, null::smallint), (5, 'tato', 250, null::smallint, null::smallint), (6, 'alex', 400, null::smallint, null::smallint), (6, 'becerra', 500, null::smallint, null::smallint), (6, 'mario', 200, null::smallint, null::smallint), (6, 'rober', 300, null::smallint, null::smallint), (7, 'david', 500, null::smallint, null::smallint), (7, 'jaco', 350, null::smallint, null::smallint), (7, 'mario', 200, null::smallint, null::smallint), (7, 'pepe', 350, null::smallint, null::smallint), (8, 'alex', 400, null::smallint, null::smallint), (8, 'david', 500, null::smallint, null::smallint), (8, 'mario', 200, null::smallint, null::smallint), (8, 'rober', 300, null::smallint, null::smallint), (9, 'alex', 300, null::smallint, null::smallint), (9, 'david', 500, null::smallint, null::smallint), (9, 'mateo', 200, null::smallint, null::smallint), (9, 'rober', 400, null::smallint, null::smallint), (10, 'adri', 500, null::smallint, null::smallint), (10, 'jaco', 300, null::smallint, null::smallint), (10, 'mateo', 400, null::smallint, null::smallint), (10, 'pepe', 200, null::smallint, null::smallint), (11, 'mario', 400, null::smallint, null::smallint), (11, 'mateo', 250, null::smallint, null::smallint), (11, 'pablo', 500, null::smallint, null::smallint), (11, 'rober', 250, null::smallint, null::smallint), (12, 'adri', 165, null::smallint, null::smallint), (12, 'david', 500, null::smallint, null::smallint), (12, 'pablo', 165, null::smallint, null::smallint), (12, 'rober', 400, null::smallint, null::smallint), (12, 'tato', 165, null::smallint, null::smallint), (13, 'adri', 500, null::smallint, null::smallint), (13, 'alex', 400, null::smallint, null::smallint), (13, 'pedro', 250, null::smallint, null::smallint), (13, 'rober', 250, null::smallint, null::smallint), (14, 'adri', 300, null::smallint, null::smallint), (14, 'becerra', 400, null::smallint, null::smallint), (14, 'david', 200, null::smallint, null::smallint), (14, 'pablo', 500, null::smallint, null::smallint), (15, 'adri', 300, null::smallint, null::smallint), (15, 'mateo', 200, null::smallint, null::smallint), (15, 'pablo', 500, null::smallint, null::smallint), (15, 'pedro', 400, null::smallint, null::smallint) $$, 'las 61 penalizaciones históricas, idénticas al fixture');
select is((select count(*)::int from (select distinct temporada_id, jornada, participante_id from public.penalizaciones) d), 61, 'sin filas duplicadas');
select is((select penalizado_cent::int from public.v_bote where temporada_id = '2026-27'), 20995, 'total penalizado 209,95 €');
select is((select sum(importe_cent)::int from public.penalizaciones where temporada_id = '2026-27' and jornada = 12), 1395, 'J12 conserva el redondeo histórico (13,95 €)');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'adri'), 2815, 'acumulado de adri');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'pablo'), 2665, 'acumulado de pablo');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'david'), 2200, 'acumulado de david');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'rober'), 1900, 'acumulado de rober');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'alex'), 1850, 'acumulado de alex');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'jaco'), 1750, 'acumulado de jaco');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'tato'), 1715, 'acumulado de tato');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'pepe'), 1500, 'acumulado de pepe');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'mario'), 1400, 'acumulado de mario');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'mateo'), 1250, 'acumulado de mateo');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'pedro'), 1050, 'acumulado de pedro');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'becerra'), 900, 'acumulado de becerra');

-- Lo desconocido no se inventa y lo penalizado no es lo pagado
select is((select count(*)::int from public.puntuaciones), 0, 'ninguna puntuación: los puntos de J1–J15 son desconocidos');
select is((select count(*)::int from public.pagos), 0, 'ningún pago registrado');
select results_eq($$ select recaudado_cent::int, exento_cent::int from public.v_bote where temporada_id = '2026-27' $$, $$ values (0, 0) $$, 'recaudado 0 y sin exención mientras la temporada está activa');
select ok((select count(*) from private.auditoria where tabla = 'penalizaciones' and accion = 'INSERT') >= 61, 'la carga queda auditada');

-- Seguridad intacta: lectura pública, escritura solo para el administrador con MFA
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'admin@example.test');
insert into private.administradores (user_id) values ('11111111-1111-1111-1111-111111111111');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from public.v_economia where temporada_id = '2026-27'), 12, 'anon lee la economía');
select throws_ok($$ insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent) values ('2026-27', 16, 'mario', 100) $$, '42501', null, 'anon no escribe penalizaciones');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$ select public.anadir_puntos_historicos('2026-27', 1::smallint, '[]') $$, '42501', null, 'el administrador sin MFA (aal1) no añade puntos');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
select throws_ok($$ select public.importar_jornada_historica('2026-27', 1::smallint, '[{"participante_id":"mario","importe_cent":500}]') $$, 'P0001', null, 'el histórico no se reimporta ni se sobrescribe');
select throws_ok($$ insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent) values ('2026-27', 1, 'adri', 100) $$, '23505', null, 'no se puede duplicar una penalización');

-- Los puntos podrán añadirse después sin alterar las penalizaciones (puntos SINTÉTICOS, se revierten)
select lives_ok($$ select public.anadir_puntos_historicos('2026-27', 1::smallint, '[{"participante_id":"mario","puntos":"40"},{"participante_id":"tato","puntos":"41"},{"participante_id":"rober","puntos":"42"},{"participante_id":"pablo","puntos":"43"},{"participante_id":"pepe","puntos":"44"},{"participante_id":"pedro","puntos":"45"},{"participante_id":"adri","puntos":"46"},{"participante_id":"alex","puntos":"47"},{"participante_id":"mateo","puntos":"48"},{"participante_id":"david","puntos":"49"},{"participante_id":"becerra","puntos":"50"},{"participante_id":"jaco","puntos":"51"}]'::jsonb) $$, 'el administrador con MFA añade puntos a J1');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada = 1), 12, 'J1 tiene ahora 12 puntuaciones');
select results_eq($$ select participante_id, importe_cent from public.penalizaciones where temporada_id = '2026-27' and jornada = 1 order by 1 $$, $$ values ('adri', 500), ('jaco', 200), ('pablo', 350), ('tato', 350) $$, 'las penalizaciones de J1 no cambian');
select is((select penalizado_cent::int from public.v_bote where temporada_id = '2026-27'), 20995, 'el total sigue en 209,95 €');
reset role;
select * from finish();
rollback;
