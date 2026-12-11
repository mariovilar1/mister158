-- GENERADO por scripts/generar-carga-temporada.js a partir de tests/fixtures/historico-2026-27.json. No editar a mano.
-- Carga real de la temporada 2026/27: 12 participantes, 38 jornadas, J1–J15 históricas (D3).
-- Las puntuaciones de J1–J15 se desconocen: NO se crean filas en public.puntuaciones (ni ceros ni inventadas).
-- No se registra ningún pago: las penalizaciones acumuladas no son pagos.
-- Las filas quedan registradas en private.auditoria por los triggers del esquema.

-- Salvaguarda contra duplicados: la carga solo se ejecuta sobre una base sin estos datos.
do $$
begin
  if exists (select 1 from public.temporadas where id = '2026-27' or nombre = '2026/27')
     or exists (select 1 from public.participantes where id in ('mario', 'tato', 'rober', 'pablo', 'pepe', 'pedro', 'adri', 'alex', 'mateo', 'david', 'becerra', 'jaco'))
     or exists (select 1 from public.participantes where nombre in ('Mario', 'Tato', 'Rober', 'Pablo', 'Pepe', 'Pedro', 'Adri', 'Alex', 'Mateo', 'David', 'Becerra', 'Jaco')) then
    raise exception 'La temporada 2026-27 o sus participantes ya existen: la carga no se repite' using errcode = 'P0001';
  end if;
end;
$$;

insert into public.participantes (id, nombre, iniciales) values
  ('mario', 'Mario', 'MAR'),
  ('tato', 'Tato', 'TAT'),
  ('rober', 'Rober', 'ROB'),
  ('pablo', 'Pablo', 'PAB'),
  ('pepe', 'Pepe', 'PEP'),
  ('pedro', 'Pedro', 'PED'),
  ('adri', 'Adri', 'ADR'),
  ('alex', 'Alex', 'ALE'),
  ('mateo', 'Mateo', 'MAT'),
  ('david', 'David', 'DAV'),
  ('becerra', 'Becerra', 'BEC'),
  ('jaco', 'Jaco', 'JAC');

insert into public.temporadas (id, nombre, jornadas_total, estado, regla_id, redondeo_multiplo_cent) values
  ('2026-27', '2026/27', 38, 'activa', 'v1-cola-5-4-3-2-redondeo-abajo-0,05', 5);

insert into public.temporada_participantes (temporada_id, participante_id) values
  ('2026-27', 'mario'),
  ('2026-27', 'tato'),
  ('2026-27', 'rober'),
  ('2026-27', 'pablo'),
  ('2026-27', 'pepe'),
  ('2026-27', 'pedro'),
  ('2026-27', 'adri'),
  ('2026-27', 'alex'),
  ('2026-27', 'mateo'),
  ('2026-27', 'david'),
  ('2026-27', 'becerra'),
  ('2026-27', 'jaco');

insert into public.tramos_penalizacion (temporada_id, posicion_desde_cola, importe_cent) values
  ('2026-27', 1, 500),
  ('2026-27', 2, 400),
  ('2026-27', 3, 300),
  ('2026-27', 4, 200);

-- J1–J15: publicadas con origen histórico (sin regla: se conservan tal cual se publicaron).
insert into public.jornadas (temporada_id, numero, estado, origen, publicada_en)
  select '2026-27', n, 'publicada', 'historico', now() from generate_series(1, 15) n;
-- J16–J38: pendientes.
insert into public.jornadas (temporada_id, numero)
  select '2026-27', n from generate_series(16, 38) n;

-- Penalizaciones históricas, importes originales en céntimos (posiciones desconocidas: NULL).
insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent) values
  ('2026-27', 1, 'adri', 500),
  ('2026-27', 1, 'pablo', 350),
  ('2026-27', 1, 'tato', 350),
  ('2026-27', 1, 'jaco', 200),
  ('2026-27', 2, 'pepe', 500),
  ('2026-27', 2, 'jaco', 400),
  ('2026-27', 2, 'pablo', 300),
  ('2026-27', 2, 'mario', 200),
  ('2026-27', 3, 'tato', 500),
  ('2026-27', 3, 'alex', 350),
  ('2026-27', 3, 'pablo', 350),
  ('2026-27', 3, 'mario', 200),
  ('2026-27', 4, 'pepe', 450),
  ('2026-27', 4, 'tato', 450),
  ('2026-27', 4, 'adri', 300),
  ('2026-27', 4, 'mateo', 200),
  ('2026-27', 5, 'jaco', 500),
  ('2026-27', 5, 'pedro', 400),
  ('2026-27', 5, 'tato', 250),
  ('2026-27', 5, 'adri', 250),
  ('2026-27', 6, 'becerra', 500),
  ('2026-27', 6, 'alex', 400),
  ('2026-27', 6, 'rober', 300),
  ('2026-27', 6, 'mario', 200),
  ('2026-27', 7, 'david', 500),
  ('2026-27', 7, 'jaco', 350),
  ('2026-27', 7, 'pepe', 350),
  ('2026-27', 7, 'mario', 200),
  ('2026-27', 8, 'david', 500),
  ('2026-27', 8, 'alex', 400),
  ('2026-27', 8, 'rober', 300),
  ('2026-27', 8, 'mario', 200),
  ('2026-27', 9, 'david', 500),
  ('2026-27', 9, 'rober', 400),
  ('2026-27', 9, 'alex', 300),
  ('2026-27', 9, 'mateo', 200),
  ('2026-27', 10, 'adri', 500),
  ('2026-27', 10, 'mateo', 400),
  ('2026-27', 10, 'jaco', 300),
  ('2026-27', 10, 'pepe', 200),
  ('2026-27', 11, 'pablo', 500),
  ('2026-27', 11, 'mario', 400),
  ('2026-27', 11, 'mateo', 250),
  ('2026-27', 11, 'rober', 250),
  ('2026-27', 12, 'david', 500),
  ('2026-27', 12, 'rober', 400),
  ('2026-27', 12, 'pablo', 165),
  ('2026-27', 12, 'tato', 165),
  ('2026-27', 12, 'adri', 165),
  ('2026-27', 13, 'adri', 500),
  ('2026-27', 13, 'alex', 400),
  ('2026-27', 13, 'rober', 250),
  ('2026-27', 13, 'pedro', 250),
  ('2026-27', 14, 'pablo', 500),
  ('2026-27', 14, 'becerra', 400),
  ('2026-27', 14, 'adri', 300),
  ('2026-27', 14, 'david', 200),
  ('2026-27', 15, 'pablo', 500),
  ('2026-27', 15, 'pedro', 400),
  ('2026-27', 15, 'adri', 300),
  ('2026-27', 15, 'mateo', 200);

-- Comprobación final: si algo no cuadra, la migración entera se revierte.
do $$
declare
  v_total bigint;
  v_malos text;
begin
  select sum(importe_cent) into v_total from public.penalizaciones where temporada_id = '2026-27';
  if v_total is distinct from 20995 then
    raise exception 'Total histórico % distinto de 20995', v_total;
  end if;
  select string_agg(e.participante_id, ', ') into v_malos
    from (values ('mario', 1400), ('tato', 1715), ('rober', 1900), ('pablo', 2665), ('pepe', 1500), ('pedro', 1050), ('adri', 2815), ('alex', 1850), ('mateo', 1250), ('david', 2200), ('becerra', 900), ('jaco', 1750)) esperado(participante_id, cent)
    join public.v_economia e on e.temporada_id = '2026-27' and e.participante_id = esperado.participante_id
   where e.penalizado_cent <> esperado.cent or e.pagado_cent <> 0;
  if v_malos is not null then
    raise exception 'Acumulados incorrectos: %', v_malos;
  end if;
  if (select count(*) from public.puntuaciones where temporada_id = '2026-27') <> 0
     or (select count(*) from public.pagos where temporada_id = '2026-27') <> 0
     or (select count(*) from public.jornadas where temporada_id = '2026-27') <> 38 then
    raise exception 'Carga incoherente (puntuaciones, pagos o jornadas)';
  end if;
end;
$$;
