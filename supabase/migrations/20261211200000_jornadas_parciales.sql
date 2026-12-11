-- D13 — Jornadas parciales (aprobada por Mario el 11/12/2026).
-- Tres estados: pendiente (sin puntos), parcial (puntos provisionales: cuentan en la clasificación general, sin
-- penalizaciones ni efecto en el bote) y publicada (= finalizada: puntos definitivos y penalizaciones).
-- Cambios mínimos sobre el modelo existente: un valor más en jornadas.estado, el disparador de puntuaciones acepta
-- jornadas parciales, un disparador de coherencia en jornadas y la RPC guardar_jornada_parcial. Sin tablas nuevas.
-- No cambia RLS, MFA, publicar_jornada (al finalizar ya borra los puntos antes de insertar: no hay duplicados), las
-- vistas económicas (ya filtran estado = 'publicada') ni el cierre de temporada (ya exige todas publicadas).
-- Compatible con la web y el panel publicados: para ellos una jornada parcial es una jornada no publicada.

alter table public.jornadas drop constraint jornadas_estado_check;
alter table public.jornadas add constraint jornadas_estado_check
  check (estado in ('pendiente', 'parcial', 'publicada'));
comment on column public.jornadas.estado is
  'pendiente: sin puntos; parcial: puntos provisionales sin penalizaciones (D13); publicada: finalizada.';

-- Las puntuaciones cuelgan de jornadas parciales o publicadas; las penalizaciones, solo de publicadas (sin cambios).
create function private.exigir_jornada_con_puntos()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_estado text;
begin
  select estado into v_estado from public.jornadas where temporada_id = new.temporada_id and numero = new.jornada;
  if v_estado is null or v_estado not in ('parcial', 'publicada') then
    raise exception 'J% no está publicada ni es parcial', new.jornada using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger puntuaciones_jornada_publicada on public.puntuaciones;
create trigger puntuaciones_jornada_con_puntos before insert or update on public.puntuaciones
  for each row execute function private.exigir_jornada_con_puntos();

-- Coherencia del estado: una jornada no publicada no tiene penalizaciones; una pendiente no tiene puntos.
create function private.validar_estado_jornada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.estado <> 'publicada' and exists (
       select 1 from public.penalizaciones where temporada_id = new.temporada_id and jornada = new.numero) then
    raise exception 'J%: una jornada % no puede tener penalizaciones', new.numero, new.estado using errcode = 'P0001';
  end if;
  if new.estado = 'pendiente' and exists (
       select 1 from public.puntuaciones where temporada_id = new.temporada_id and jornada = new.numero) then
    raise exception 'J%: una jornada pendiente no puede tener puntos', new.numero using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger jornadas_estado_coherente before update on public.jornadas
  for each row when (old.estado is distinct from new.estado)
  execute function private.validar_estado_jornada();

-- Guarda (o actualiza) los puntos provisionales de una jornada no finalizada. Sin penalizaciones.
-- p_puntuaciones: [{"participante_id": "mario", "puntos": "12.00", "saldo_negativo": false}, ...] (toda la plantilla)
create function public.guardar_jornada_parcial(p_temporada text, p_numero smallint, p_puntuaciones jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_estado text;
  v_origen text;
  v_plantilla int;
begin
  if not (select private.es_admin()) then
    raise exception 'Operación reservada al administrador con MFA' using errcode = '42501';
  end if;
  select estado, origen into v_estado, v_origen from public.jornadas
   where temporada_id = p_temporada and numero = p_numero for update;
  if v_origen = 'historico' then
    raise exception 'J% es histórica: no puede ser parcial (D3)', p_numero using errcode = 'P0001';
  end if;
  if v_estado = 'publicada' then
    raise exception 'J% ya está finalizada: corrígela con publicar_jornada', p_numero using errcode = 'P0001';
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

  insert into public.jornadas (temporada_id, numero, estado)
  values (p_temporada, p_numero, 'parcial')
  on conflict (temporada_id, numero) do update set estado = 'parcial';

  delete from public.puntuaciones where temporada_id = p_temporada and jornada = p_numero;
  insert into public.puntuaciones (temporada_id, jornada, participante_id, puntos, saldo_negativo)
  select p_temporada, p_numero, e ->> 'participante_id', (e ->> 'puntos')::numeric,
         coalesce((e ->> 'saldo_negativo')::boolean, false)
    from jsonb_array_elements(p_puntuaciones) e;
end;
$$;
revoke all on function public.guardar_jornada_parcial(text, smallint, jsonb) from public, anon;
grant execute on function public.guardar_jornada_parcial(text, smallint, jsonb) to authenticated;
