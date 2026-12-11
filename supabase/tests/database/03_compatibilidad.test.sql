-- GENERADO por scripts/generar-prueba-compatibilidad.js. No editar a mano.
-- Compatibilidad motor JS <-> base de datos con el histórico real J1–J15 y una J16 sintética.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);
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
insert into public.participantes (id, nombre, iniciales) values ('mario', 'Mario', 'MA'), ('tato', 'Tato', 'TA'), ('rober', 'Rober', 'RO'), ('pablo', 'Pablo', 'PA'), ('pepe', 'Pepe', 'PE'), ('pedro', 'Pedro', 'PE'), ('adri', 'Adri', 'AD'), ('alex', 'Alex', 'AL'), ('mateo', 'Mateo', 'MA'), ('david', 'David', 'DA'), ('becerra', 'Becerra', 'BE'), ('jaco', 'Jaco', 'JA');
insert into public.temporadas (id, nombre, jornadas_total, regla_id) values ('2026-27', '2026/27', 38, 'v1-cola-5-4-3-2-redondeo-abajo-0,05');
insert into public.temporada_participantes (temporada_id, participante_id) select '2026-27', id from public.participantes;
insert into public.tramos_penalizacion values ('2026-27', 1, 500), ('2026-27', 2, 400), ('2026-27', 3, 300), ('2026-27', 4, 200);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
select public.importar_jornada_historica('2026-27', 1::smallint, '[{"participante_id":"adri","importe_cent":500},{"participante_id":"pablo","importe_cent":350},{"participante_id":"tato","importe_cent":350},{"participante_id":"jaco","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 2::smallint, '[{"participante_id":"pepe","importe_cent":500},{"participante_id":"jaco","importe_cent":400},{"participante_id":"pablo","importe_cent":300},{"participante_id":"mario","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 3::smallint, '[{"participante_id":"tato","importe_cent":500},{"participante_id":"alex","importe_cent":350},{"participante_id":"pablo","importe_cent":350},{"participante_id":"mario","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 4::smallint, '[{"participante_id":"pepe","importe_cent":450},{"participante_id":"tato","importe_cent":450},{"participante_id":"adri","importe_cent":300},{"participante_id":"mateo","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 5::smallint, '[{"participante_id":"jaco","importe_cent":500},{"participante_id":"pedro","importe_cent":400},{"participante_id":"tato","importe_cent":250},{"participante_id":"adri","importe_cent":250}]'::jsonb);
select public.importar_jornada_historica('2026-27', 6::smallint, '[{"participante_id":"becerra","importe_cent":500},{"participante_id":"alex","importe_cent":400},{"participante_id":"rober","importe_cent":300},{"participante_id":"mario","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 7::smallint, '[{"participante_id":"david","importe_cent":500},{"participante_id":"jaco","importe_cent":350},{"participante_id":"pepe","importe_cent":350},{"participante_id":"mario","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 8::smallint, '[{"participante_id":"david","importe_cent":500},{"participante_id":"alex","importe_cent":400},{"participante_id":"rober","importe_cent":300},{"participante_id":"mario","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 9::smallint, '[{"participante_id":"david","importe_cent":500},{"participante_id":"rober","importe_cent":400},{"participante_id":"alex","importe_cent":300},{"participante_id":"mateo","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 10::smallint, '[{"participante_id":"adri","importe_cent":500},{"participante_id":"mateo","importe_cent":400},{"participante_id":"jaco","importe_cent":300},{"participante_id":"pepe","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 11::smallint, '[{"participante_id":"pablo","importe_cent":500},{"participante_id":"mario","importe_cent":400},{"participante_id":"mateo","importe_cent":250},{"participante_id":"rober","importe_cent":250}]'::jsonb);
select public.importar_jornada_historica('2026-27', 12::smallint, '[{"participante_id":"david","importe_cent":500},{"participante_id":"rober","importe_cent":400},{"participante_id":"pablo","importe_cent":165},{"participante_id":"tato","importe_cent":165},{"participante_id":"adri","importe_cent":165}]'::jsonb);
select public.importar_jornada_historica('2026-27', 13::smallint, '[{"participante_id":"adri","importe_cent":500},{"participante_id":"alex","importe_cent":400},{"participante_id":"rober","importe_cent":250},{"participante_id":"pedro","importe_cent":250}]'::jsonb);
select public.importar_jornada_historica('2026-27', 14::smallint, '[{"participante_id":"pablo","importe_cent":500},{"participante_id":"becerra","importe_cent":400},{"participante_id":"adri","importe_cent":300},{"participante_id":"david","importe_cent":200}]'::jsonb);
select public.importar_jornada_historica('2026-27', 15::smallint, '[{"participante_id":"pablo","importe_cent":500},{"participante_id":"pedro","importe_cent":400},{"participante_id":"adri","importe_cent":300},{"participante_id":"mateo","importe_cent":200}]'::jsonb);
select is((select penalizado_cent::int from public.v_bote where temporada_id = '2026-27'), 20995, 'histórico J1–J15 importado: 209,95 €');
select lives_ok($$ select public.publicar_jornada('2026-27', 16::smallint, '[{"participante_id":"mario","puntos":"55.00","saldo_negativo":false},{"participante_id":"tato","puntos":"48.50","saldo_negativo":false},{"participante_id":"rober","puntos":"12.25","saldo_negativo":false},{"participante_id":"pablo","puntos":"5.00","saldo_negativo":false},{"participante_id":"pepe","puntos":"12.25","saldo_negativo":false},{"participante_id":"pedro","puntos":"61.00","saldo_negativo":false},{"participante_id":"adri","puntos":"12.25","saldo_negativo":false},{"participante_id":"alex","puntos":"70.00","saldo_negativo":false},{"participante_id":"mateo","puntos":"40.00","saldo_negativo":false},{"participante_id":"david","puntos":"3.00","saldo_negativo":false},{"participante_id":"becerra","puntos":"33.50","saldo_negativo":false},{"participante_id":"jaco","puntos":"66.00","saldo_negativo":false}]'::jsonb, '[{"participante_id":"david","importe_cent":500,"posicion_desde":12,"posicion_hasta":12},{"participante_id":"pablo","importe_cent":400,"posicion_desde":11,"posicion_hasta":11},{"participante_id":"adri","importe_cent":165,"posicion_desde":8,"posicion_hasta":10},{"participante_id":"pepe","importe_cent":165,"posicion_desde":8,"posicion_hasta":10},{"participante_id":"rober","importe_cent":165,"posicion_desde":8,"posicion_hasta":10}]'::jsonb, 'v1-cola-5-4-3-2-redondeo-abajo-0,05') $$, 'J16 calculada por el motor se publica');
select is((select penalizado_cent::int from public.v_bote where temporada_id = '2026-27'), 22390, 'total igual al del motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'pablo'), 3065, 'pablo: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'adri'), 2980, 'adri: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'david'), 2700, 'david: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'rober'), 2065, 'rober: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'alex'), 1850, 'alex: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'jaco'), 1750, 'jaco: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'tato'), 1715, 'tato: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'pepe'), 1665, 'pepe: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'mario'), 1400, 'mario: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'mateo'), 1250, 'mateo: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'pedro'), 1050, 'pedro: igual que el motor');
select is((select penalizado_cent::int from public.v_economia where temporada_id = '2026-27' and participante_id = 'becerra'), 900, 'becerra: igual que el motor');
select results_eq($$ select participante_id from public.puntuaciones where temporada_id = '2026-27' and jornada = 16 and puntos = 12.25 order by 1 $$, array['adri', 'pepe', 'rober']::text[], 'los decimales se guardan exactos');
reset role;
select * from finish();
rollback;
