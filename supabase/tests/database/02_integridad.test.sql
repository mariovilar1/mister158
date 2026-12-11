-- Integridad del modelo: histórico, edición, separación de temporadas, cierre, exención, pagos y D8.
begin;
create extension if not exists pgtap with schema extensions;
select plan(44);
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

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'admin@example.test');
insert into private.administradores (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.participantes (id, nombre, iniciales) values
  ('ana', 'Ana', 'A'), ('bea', 'Bea', 'B'), ('carla', 'Carla', 'C'), ('dani', 'Dani', 'D'), ('eva', 'Eva', 'E'), ('fede', 'Fede', 'F');
-- Temporada A: 3 jornadas, plantilla de 5 (sin fede).
insert into public.temporadas (id, nombre, jornadas_total, regla_id) values ('2026-27', '2026/27', 3, 'v1');
insert into public.temporada_participantes (temporada_id, participante_id)
  select '2026-27', id from public.participantes where id <> 'fede';
insert into public.tramos_penalizacion values ('2026-27', 1, 500), ('2026-27', 2, 400), ('2026-27', 3, 300), ('2026-27', 4, 200);
-- Temporada B: independiente, con fede.
insert into public.temporadas (id, nombre, jornadas_total, regla_id) values ('2027-28', '2027/28', 38, 'v1');
insert into public.temporada_participantes (temporada_id, participante_id)
  select '2027-28', id from public.participantes;
insert into public.tramos_penalizacion values ('2027-28', 1, 500), ('2027-28', 2, 400), ('2027-28', 3, 300), ('2027-28', 4, 200);

-- Todo lo que sigue se hace como administrador con MFA, igual que desde la app.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);

-- ---------- Histórico (D3) ----------
select lives_ok($$ select public.importar_jornada_historica('2026-27', 1::smallint,
  '[{"participante_id":"ana","importe_cent":500},{"participante_id":"bea","importe_cent":350},{"participante_id":"carla","importe_cent":350},{"participante_id":"dani","importe_cent":200}]') $$,
  'importa J1 histórica sin puntos');
select is((select count(*)::int from public.puntuaciones where temporada_id = '2026-27' and jornada = 1), 0, 'J1 histórica no tiene puntuaciones (no se inventan ceros)');
select throws_ok($$ select public.importar_jornada_historica('2026-27', 1::smallint, '[{"participante_id":"ana","importe_cent":100}]') $$,
  'P0001', null, 'el histórico publicado no se sobrescribe');
select throws_ok($$ select public.publicar_jornada('2026-27', 1::smallint,
  '[{"participante_id":"ana","puntos":1},{"participante_id":"bea","puntos":2},{"participante_id":"carla","puntos":3},{"participante_id":"dani","puntos":4},{"participante_id":"eva","puntos":5}]',
  '[]', 'v1') $$, 'P0001', null, 'una jornada histórica no se recalcula con publicar_jornada');
select lives_ok($$ select public.anadir_puntos_historicos('2026-27', 1::smallint,
  '[{"participante_id":"ana","puntos":1},{"participante_id":"bea","puntos":2},{"participante_id":"carla","puntos":2},{"participante_id":"dani","puntos":4},{"participante_id":"eva","puntos":5}]') $$,
  'se añaden los puntos a la J1 histórica');
select is((select sum(importe_cent)::int from public.penalizaciones where temporada_id = '2026-27' and jornada = 1), 1400,
  'añadir puntos no altera las penalizaciones históricas');
select throws_ok($$ update public.jornadas set origen = 'calculado' where temporada_id = '2026-27' and numero = 1 $$,
  'P0001', null, 'una jornada histórica no cambia de origen');
select throws_ok($$ select public.anadir_puntos_historicos('2026-27', 2::smallint, '[]') $$, 'P0001', null, 'añadir puntos históricos exige jornada histórica');

-- ---------- Publicación y validaciones ----------
select throws_ok($$ select public.publicar_jornada('2026-27', 2::smallint,
  '[{"participante_id":"ana","puntos":1},{"participante_id":"bea","puntos":2}]', '[]', 'v1') $$,
  'P0001', null, 'no se publica sin los puntos de toda la plantilla');
select throws_ok($$ select public.publicar_jornada('2026-27', 2::smallint,
  '[{"participante_id":"ana","puntos":null},{"participante_id":"bea","puntos":2},{"participante_id":"carla","puntos":3},{"participante_id":"dani","puntos":4},{"participante_id":"eva","puntos":5}]', '[]', 'v1') $$,
  'P0001', null, 'no se publica con puntos vacíos');
select throws_ok($$ select public.publicar_jornada('2026-27', 2::smallint,
  '[{"participante_id":"ana","puntos":1.555},{"participante_id":"bea","puntos":2},{"participante_id":"carla","puntos":3},{"participante_id":"dani","puntos":4},{"participante_id":"eva","puntos":5}]', '[]', 'v1') $$,
  '23514', null, 'D7: más de 2 decimales se rechaza, no se redondea');
select throws_ok($$ select public.publicar_jornada('2026-27', 2::smallint,
  '[{"participante_id":"ana","puntos":1},{"participante_id":"bea","puntos":2},{"participante_id":"carla","puntos":3},{"participante_id":"dani","puntos":4},{"participante_id":"fede","puntos":5}]', '[]', 'v1') $$,
  '23503', null, 'separación de temporadas: fede no está en la plantilla 2026/27');
select throws_ok($$ select public.publicar_jornada('2026-27', 4::smallint,
  '[{"participante_id":"ana","puntos":1},{"participante_id":"bea","puntos":2},{"participante_id":"carla","puntos":3},{"participante_id":"dani","puntos":4},{"participante_id":"eva","puntos":5}]', '[]', 'v1') $$,
  'P0001', null, 'no hay jornada 4 en una temporada de 3');
set constraints all immediate;
select throws_ok($$ select public.publicar_jornada('2026-27', 2::smallint,
  '[{"participante_id":"ana","puntos":1},{"participante_id":"bea","puntos":2},{"participante_id":"carla","puntos":3},{"participante_id":"dani","puntos":4},{"participante_id":"eva","puntos":5}]',
  '[{"participante_id":"ana","importe_cent":500},{"participante_id":"bea","importe_cent":500},{"participante_id":"carla","importe_cent":500}]', 'v1') $$,
  'P0001', null, 'las penalizaciones de una jornada no superan el máximo (14 €)');
select throws_ok($$ insert into public.puntuaciones values ('2026-27', 3, 'ana', 10) $$, 'P0001', null, 'no hay puntuaciones en jornadas sin publicar');

select lives_ok($$ select public.publicar_jornada('2026-27', 2::smallint,
  '[{"participante_id":"ana","puntos":100},{"participante_id":"bea","puntos":20.25},{"participante_id":"carla","puntos":"20.25"},{"participante_id":"dani","puntos":-3},{"participante_id":"eva","puntos":50}]',
  '[{"participante_id":"dani","importe_cent":500},{"participante_id":"bea","importe_cent":350},{"participante_id":"carla","importe_cent":350},{"participante_id":"eva","importe_cent":200}]', 'v1') $$,
  'publica J2 con decimales y negativos');

-- ---------- Edición de una jornada anterior: solo cambia esa jornada ----------
create temp table antes_j1 as select * from public.penalizaciones where temporada_id = '2026-27' and jornada = 1;
select lives_ok($$ select public.publicar_jornada('2026-27', 2::smallint,
  '[{"participante_id":"ana","puntos":100},{"participante_id":"bea","puntos":20.25},{"participante_id":"carla","puntos":30},{"participante_id":"dani","puntos":-3},{"participante_id":"eva","puntos":50}]',
  '[{"participante_id":"dani","importe_cent":500},{"participante_id":"bea","importe_cent":400},{"participante_id":"carla","importe_cent":300},{"participante_id":"eva","importe_cent":200}]', 'v1') $$,
  'reedita J2');
select is((select importe_cent from public.penalizaciones where temporada_id = '2026-27' and jornada = 2 and participante_id = 'carla'), 300, 'J2 refleja la corrección');
select set_eq($$ select * from public.penalizaciones where temporada_id = '2026-27' and jornada = 1 $$, $$ select * from antes_j1 $$,
  'editar J2 no toca la J1 histórica');

-- ---------- Economía ----------
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'dani'), 700, 'v_economia: penalizado acumulado de dani');
select is((select penalizado_cent::int from public.v_bote where temporada_id = '2026-27'), 2800, 'v_bote: total penalizado 2026/27');
select is((select coalesce(sum(penalizado_cent), 0)::int from public.v_economia where temporada_id = '2027-28'), 0, 'la temporada 2027/28 no hereda importes');

-- ---------- Pagos y cierre ----------
select throws_ok($$ insert into public.pagos (temporada_id, participante_id, importe_cent) values ('2026-27', 'dani', 700) $$,
  'P0001', null, 'no hay pagos con la temporada activa');
select throws_ok($$ update public.temporadas set campeon_id = 'ana' where id = '2026-27' $$, null, null, 'no se asigna campeón a mano con la temporada activa');
select throws_ok($$ update public.temporadas set estado = 'cerrada' where id = '2026-27' $$, 'P0001', null, 'cierre bloqueado con jornadas pendientes');

-- J3 con empate en cabeza: ana 100+1+0 = 101; eva 5+50+46 = 101.
select lives_ok($$ select public.publicar_jornada('2026-27', 3::smallint,
  '[{"participante_id":"ana","puntos":0},{"participante_id":"bea","puntos":10},{"participante_id":"carla","puntos":11},{"participante_id":"dani","puntos":12},{"participante_id":"eva","puntos":46}]',
  '[{"participante_id":"ana","importe_cent":500},{"participante_id":"bea","importe_cent":400},{"participante_id":"carla","importe_cent":300},{"participante_id":"dani","importe_cent":200}]', 'v1') $$,
  'publica J3');
select throws_ok($$ update public.temporadas set estado = 'cerrada' where id = '2026-27' $$, 'P0001', null, 'cierre bloqueado con empate en cabeza (D2)');
select is((select campeon_id from public.temporadas where id = '2026-27'), null, 'sin campeón mientras haya empate');

-- Se corrige J3 (ana 0,5): ana 101,5 gana.
select lives_ok($$ select public.publicar_jornada('2026-27', 3::smallint,
  '[{"participante_id":"ana","puntos":0.5},{"participante_id":"bea","puntos":10},{"participante_id":"carla","puntos":11},{"participante_id":"dani","puntos":12},{"participante_id":"eva","puntos":46}]',
  '[{"participante_id":"ana","importe_cent":500},{"participante_id":"bea","importe_cent":400},{"participante_id":"carla","importe_cent":300},{"participante_id":"dani","importe_cent":200}]', 'v1') $$,
  'corrige J3');
select lives_ok($$ update public.temporadas set estado = 'cerrada' where id = '2026-27' $$, 'cierre con líder único');
select is((select campeon_id from public.temporadas where id = '2026-27'), 'ana', 'la base de datos asigna el campeón');
select is((select exento_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'ana'), 1000, 'el campeón queda exento de todo lo penalizado');
select is((select exigible_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'dani'), 900, 'los demás pagan lo suyo (sin redistribuir)');
select is((select exigible_cent::int from public.v_bote where temporada_id = '2026-27'), 4200 - 1000, 'exigible total = penalizado − exención');
select throws_ok($$ select public.publicar_jornada('2026-27', 3::smallint,
  '[{"participante_id":"ana","puntos":1},{"participante_id":"bea","puntos":10},{"participante_id":"carla","puntos":11},{"participante_id":"dani","puntos":12},{"participante_id":"eva","puntos":46}]', '[]', 'v1') $$,
  'P0001', null, 'una temporada cerrada no admite cambios deportivos');
select lives_ok($$ insert into public.pagos (temporada_id, participante_id, importe_cent) values ('2026-27', 'dani', 500) $$, 'pago con la temporada cerrada');
select is((select pendiente_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'dani'), 400, 'pendiente tras el pago');
select is((select recaudado_cent::int from public.v_bote where temporada_id = '2026-27'), 500, 'recaudado (presupuesto de la cena)');
select throws_ok($$ update public.temporadas set estado = 'activa' where id = '2026-27' $$, 'P0001', null, 'no se reabre una temporada con pagos');

-- ---------- D8: desactivación de un participante (temporada 2027/28) ----------
select throws_ok($$ delete from public.temporada_participantes where temporada_id = '2027-28' and participante_id = 'fede' $$,
  'P0001', null, 'nadie se elimina de la plantilla');
select lives_ok($$ update public.temporada_participantes set activo = false, motivo_baja = 'Abandono' where temporada_id = '2027-28' and participante_id = 'fede' $$,
  'se desactiva a fede');
select throws_ok($$ select public.publicar_jornada('2027-28', 1::smallint,
  '[{"participante_id":"ana","puntos":1},{"participante_id":"bea","puntos":2},{"participante_id":"carla","puntos":3},{"participante_id":"dani","puntos":4},{"participante_id":"eva","puntos":5},{"participante_id":"fede","puntos":6}]', '[]', 'v1') $$,
  'P0001', null, 'D8: con un desactivado no se publican jornadas');
reset role;
select ok((select count(*) from private.auditoria where tabla = 'temporada_participantes' and accion = 'UPDATE'
             and fila_nueva ->> 'activo' = 'false' and fila_nueva ->> 'participante_id' = 'fede') = 1, 'D8: la desactivación queda auditada');
set local role anon;
select is((select activo from public.v_economia where temporada_id = '2027-28' and participante_id = 'fede'), false,
  'D8: la consulta pública sigue disponible y muestra al desactivado');
reset role;

select * from finish();
rollback;
