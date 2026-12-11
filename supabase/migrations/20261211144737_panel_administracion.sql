-- =====================================================================================
-- MISTER 158 — Fase 5: funciones del panel de administración.
-- Ninguna función SECURITY DEFINER en el esquema expuesto (public): la única que necesita saltarse
-- privilegios (leer la auditoría) vive en private y comprueba es_admin() (aal2) antes de devolver nada.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- ¿La sesión actual es la del administrador con MFA? (para que el panel lo sepa; no da permisos)
-- -------------------------------------------------------------------------------------
create function public.es_administrador()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.es_admin();
$$;
revoke all on function public.es_administrador() from public, anon;
grant execute on function public.es_administrador() to authenticated;

-- -------------------------------------------------------------------------------------
-- Auditoría: solo lectura y solo para el administrador con MFA.
-- -------------------------------------------------------------------------------------
create function private.leer_auditoria_admin(p_limite integer, p_antes_de bigint)
returns table (id bigint, fecha timestamptz, tabla text, accion text, fila_anterior jsonb, fila_nueva jsonb, rol text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.es_admin()) then
    raise exception 'Operación reservada al administrador con MFA' using errcode = '42501';
  end if;
  return query
    select a.id, a.fecha, a.tabla, a.accion, a.fila_anterior, a.fila_nueva, a.rol
      from private.auditoria a
     where p_antes_de is null or a.id < p_antes_de
     order by a.id desc
     limit least(greatest(coalesce(p_limite, 50), 1), 200);
end;
$$;
revoke all on function private.leer_auditoria_admin(integer, bigint) from public, anon, authenticated;
grant execute on function private.leer_auditoria_admin(integer, bigint) to authenticated;

create function public.leer_auditoria(p_limite integer default 50, p_antes_de bigint default null)
returns table (id bigint, fecha timestamptz, tabla text, accion text, fila_anterior jsonb, fila_nueva jsonb, rol text)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.leer_auditoria_admin(p_limite, p_antes_de);
$$;
revoke all on function public.leer_auditoria(integer, bigint) from public, anon;
grant execute on function public.leer_auditoria(integer, bigint) to authenticated;

-- -------------------------------------------------------------------------------------
-- Nueva temporada (atómica). Copia la regla, el redondeo y los tramos de la temporada anterior.
-- Solo si todas las temporadas existentes están cerradas: nunca hay dos activas a la vez.
-- p_participantes: [{"id": "mario", "nombre": "Mario", "iniciales": "MAR"}, ...]
--   (los que no existan se crean; los existentes conservan su nombre)
-- -------------------------------------------------------------------------------------
create function public.crear_temporada(
  p_id text, p_nombre text, p_jornadas_total smallint, p_participantes jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_anterior public.temporadas%rowtype;
  v_n int;
begin
  if not (select private.es_admin()) then
    raise exception 'Operación reservada al administrador con MFA' using errcode = '42501';
  end if;
  if exists (select 1 from public.temporadas where estado = 'activa') then
    raise exception 'temporada_activa: cierra la temporada en curso antes de crear otra' using errcode = 'P0001';
  end if;
  select * into v_anterior from public.temporadas order by id desc limit 1;
  if v_anterior.id is null then
    raise exception 'No hay temporada anterior de la que copiar la regla' using errcode = 'P0001';
  end if;
  if p_id <= v_anterior.id then
    raise exception 'La nueva temporada debe ser posterior a %', v_anterior.id using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_participantes) is distinct from 'array' then
    raise exception 'p_participantes debe ser una lista' using errcode = 'P0001';
  end if;
  select count(distinct e ->> 'id') into v_n from jsonb_array_elements(p_participantes) e;
  if v_n <> jsonb_array_length(p_participantes)
     or v_n < (select count(*) from public.tramos_penalizacion where temporada_id = v_anterior.id) then
    raise exception 'La plantilla debe tener participantes distintos y al menos tantos como tramos' using errcode = 'P0001';
  end if;

  insert into public.participantes (id, nombre, iniciales)
  select e ->> 'id', e ->> 'nombre', e ->> 'iniciales'
    from jsonb_array_elements(p_participantes) e
  on conflict (id) do nothing;

  insert into public.temporadas (id, nombre, jornadas_total, regla_id, redondeo_multiplo_cent)
  values (p_id, p_nombre, p_jornadas_total, v_anterior.regla_id, v_anterior.redondeo_multiplo_cent);

  insert into public.temporada_participantes (temporada_id, participante_id)
  select p_id, e ->> 'id' from jsonb_array_elements(p_participantes) e;

  insert into public.tramos_penalizacion (temporada_id, posicion_desde_cola, importe_cent)
  select p_id, posicion_desde_cola, importe_cent from public.tramos_penalizacion where temporada_id = v_anterior.id;

  insert into public.jornadas (temporada_id, numero)
  select p_id, n from generate_series(1, p_jornadas_total) n;
end;
$$;
revoke all on function public.crear_temporada(text, text, smallint, jsonb) from public, anon;
grant execute on function public.crear_temporada(text, text, smallint, jsonb) to authenticated;
