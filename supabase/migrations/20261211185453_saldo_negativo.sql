-- D11 — Saldo negativo (aprobada por Mario el 11/12/2026).
-- Cuando Mister indica que un participante no puntúa por saldo negativo, se guarda ese ESTADO junto a sus puntos
-- efectivos. Un 0 legítimo (saldo_negativo = false) y un «no puntúa» se distinguen por esta columna, nunca por los
-- puntos. Las penalizaciones las sigue calculando el motor JS (A6): esta migración solo guarda el estado.
--
-- Compatible con la web y el panel anteriores: la columna tiene valor por defecto y las funciones mantienen su firma;
-- si un elemento de p_puntuaciones no trae "saldo_negativo", vale false.

alter table public.puntuaciones
  add column saldo_negativo boolean not null default false;
comment on column public.puntuaciones.saldo_negativo is
  'D11: Mister indica saldo negativo y el participante no puntúa. Los puntos guardados son los efectivos de Mister.';

-- Comprueba que "saldo_negativo", si viene, es booleano.
create function private.saldo_negativo_valido(p_puntuaciones jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select not exists (
    select 1 from jsonb_array_elements(p_puntuaciones) e
     where e ? 'saldo_negativo' and jsonb_typeof(e -> 'saldo_negativo') <> 'boolean'
  );
$$;
revoke all on function private.saldo_negativo_valido(jsonb) from public, anon;
grant execute on function private.saldo_negativo_valido(jsonb) to authenticated;

-- p_puntuaciones: [{"participante_id": "mario", "puntos": "12.50", "saldo_negativo": false}, ...]
create or replace function public.publicar_jornada(
  p_temporada text, p_numero smallint, p_puntuaciones jsonb, p_penalizaciones jsonb, p_regla_id text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_origen text;
  v_plantilla int;
  v_desactivados text;
begin
  if not (select private.es_admin()) then
    raise exception 'Operación reservada al administrador con MFA' using errcode = '42501';
  end if;
  select string_agg(participante_id, ', ' order by participante_id) into v_desactivados
    from public.temporada_participantes where temporada_id = p_temporada and not activo;
  if v_desactivados is not null then
    raise exception 'Hay participantes desactivados (%): no hay regla aplicable para publicar (D8)', v_desactivados
      using errcode = 'P0001';
  end if;
  select origen into v_origen from public.jornadas where temporada_id = p_temporada and numero = p_numero;
  if v_origen = 'historico' then
    raise exception 'J% es histórica: sus penalizaciones no se recalculan (D3)', p_numero using errcode = 'P0001';
  end if;
  select count(*) into v_plantilla from public.temporada_participantes where temporada_id = p_temporada;
  if jsonb_typeof(p_puntuaciones) is distinct from 'array' or jsonb_array_length(p_puntuaciones) <> v_plantilla
     or (select count(distinct e ->> 'participante_id') from jsonb_array_elements(p_puntuaciones) e) <> v_plantilla
     or exists (select 1 from jsonb_array_elements(p_puntuaciones) e where e -> 'puntos' is null or jsonb_typeof(e -> 'puntos') = 'null') then
    raise exception 'Se necesitan los puntos de los % participantes, sin repetir ni vacíos', v_plantilla using errcode = 'P0001';
  end if;
  if not private.saldo_negativo_valido(p_puntuaciones) then
    raise exception 'saldo_negativo debe ser true o false' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_penalizaciones) is distinct from 'array' then
    raise exception 'p_penalizaciones debe ser una lista' using errcode = 'P0001';
  end if;

  insert into public.jornadas (temporada_id, numero, estado, origen, regla_id, publicada_en)
  values (p_temporada, p_numero, 'publicada', 'calculado', p_regla_id, now())
  on conflict (temporada_id, numero) do update
     set estado = 'publicada', origen = 'calculado', regla_id = excluded.regla_id, publicada_en = now();

  delete from public.penalizaciones where temporada_id = p_temporada and jornada = p_numero;
  delete from public.puntuaciones where temporada_id = p_temporada and jornada = p_numero;

  insert into public.puntuaciones (temporada_id, jornada, participante_id, puntos, saldo_negativo)
  select p_temporada, p_numero, e ->> 'participante_id', (e ->> 'puntos')::numeric,
         coalesce((e ->> 'saldo_negativo')::boolean, false)
    from jsonb_array_elements(p_puntuaciones) e;

  insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent, posicion_desde, posicion_hasta)
  select p_temporada, p_numero, e ->> 'participante_id', (e ->> 'importe_cent')::integer,
         (e ->> 'posicion_desde')::smallint, (e ->> 'posicion_hasta')::smallint
    from jsonb_array_elements(p_penalizaciones) e;
end;
$$;

-- Añade (o corrige) los puntos de una jornada histórica sin tocar sus penalizaciones (D3), con el estado D11.
create or replace function public.anadir_puntos_historicos(p_temporada text, p_numero smallint, p_puntuaciones jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plantilla int;
begin
  if not (select private.es_admin()) then
    raise exception 'Operación reservada al administrador con MFA' using errcode = '42501';
  end if;
  if not exists (select 1 from public.jornadas where temporada_id = p_temporada and numero = p_numero and origen = 'historico') then
    raise exception 'J% no es una jornada histórica', p_numero using errcode = 'P0001';
  end if;
  select count(*) into v_plantilla from public.temporada_participantes where temporada_id = p_temporada;
  if jsonb_typeof(p_puntuaciones) is distinct from 'array' or jsonb_array_length(p_puntuaciones) <> v_plantilla
     or (select count(distinct e ->> 'participante_id') from jsonb_array_elements(p_puntuaciones) e) <> v_plantilla
     or exists (select 1 from jsonb_array_elements(p_puntuaciones) e where e -> 'puntos' is null or jsonb_typeof(e -> 'puntos') = 'null') then
    raise exception 'Se necesitan los puntos de los % participantes, sin repetir ni vacíos', v_plantilla using errcode = 'P0001';
  end if;
  if not private.saldo_negativo_valido(p_puntuaciones) then
    raise exception 'saldo_negativo debe ser true o false' using errcode = 'P0001';
  end if;
  delete from public.puntuaciones where temporada_id = p_temporada and jornada = p_numero;
  insert into public.puntuaciones (temporada_id, jornada, participante_id, puntos, saldo_negativo)
  select p_temporada, p_numero, e ->> 'participante_id', (e ->> 'puntos')::numeric,
         coalesce((e ->> 'saldo_negativo')::boolean, false)
    from jsonb_array_elements(p_puntuaciones) e;
end;
$$;
