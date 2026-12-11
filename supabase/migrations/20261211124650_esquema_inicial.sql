-- =====================================================================================
-- MISTER 158 — Esquema inicial (fase 2)
--
-- Principios:
--  * public: datos de la liga, lectura pública (anon) y escritura solo del administrador con MFA (aal2).
--  * private: datos administrativos (administradores, auditoría, notas de pago). No expuesto por la API.
--  * Importes en céntimos enteros. Puntos NUMERIC(10,2) exactos (D7). Sin dato = sin fila, nunca cero.
--  * Las penalizaciones se guardan como instantánea al publicar (A3). El histórico J1–J15 no se recalcula (D3).
--  * Las reglas de negocio se calculan en app/js/dominio/; la base de datos valida invariantes.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Esquema privado
-- -------------------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
-- authenticated necesita USAGE para evaluar private.es_admin() dentro de las políticas RLS.
-- No se conceden privilegios sobre tablas de private salvo los indicados explícitamente.
grant usage on schema private to authenticated;

-- -------------------------------------------------------------------------------------
-- Tablas públicas
-- -------------------------------------------------------------------------------------
create table public.participantes (
  id         text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,29}$'),
  nombre     text not null unique check (char_length(btrim(nombre)) between 1 and 30 and nombre = btrim(nombre)),
  iniciales  text not null check (iniciales ~ '^[[:alnum:]]{1,3}$'),
  creado_en  timestamptz not null default now()
);
comment on table public.participantes is 'Personas de la liga, estables entre temporadas. Solo nombre visible o apodo (D4).';

create table public.temporadas (
  id                     text primary key check (id ~ '^[0-9]{4}-[0-9]{2}$'),
  nombre                 text not null unique check (char_length(nombre) between 1 and 20),
  jornadas_total         smallint not null check (jornadas_total between 1 and 60),
  estado                 text not null default 'activa' check (estado in ('activa', 'cerrada')),
  regla_id               text not null,
  redondeo_multiplo_cent smallint not null default 5 check (redondeo_multiplo_cent between 1 and 100),
  campeon_id             text,
  cerrada_en             timestamptz,
  creada_en              timestamptz not null default now(),
  constraint temporada_cierre_coherente check ((estado = 'cerrada') = (cerrada_en is not null)),
  constraint temporada_campeon_solo_cerrada check (campeon_id is null or estado = 'cerrada'),
  constraint temporada_cerrada_con_campeon check (estado = 'activa' or campeon_id is not null)
);
comment on table public.temporadas is 'Temporadas. El campeón solo existe con la temporada cerrada; se asigna por trigger (sin desempate, D2).';

create table public.temporada_participantes (
  temporada_id    text not null references public.temporadas (id) on delete restrict,
  participante_id text not null references public.participantes (id) on delete restrict,
  alias           text check (alias is null or char_length(btrim(alias)) between 1 and 30),
  activo          boolean not null default true,
  desactivado_en  timestamptz,
  motivo_baja     text check (motivo_baja is null or char_length(motivo_baja) <= 200),
  primary key (temporada_id, participante_id),
  constraint tp_baja_coherente check (activo = (desactivado_en is null))
);
comment on table public.temporada_participantes is 'Plantilla de cada temporada. Desactivar no borra nada (D6/D8).';

alter table public.temporadas
  add constraint temporada_campeon_en_plantilla
  foreign key (id, campeon_id) references public.temporada_participantes (temporada_id, participante_id)
  deferrable initially deferred;

create table public.tramos_penalizacion (
  temporada_id        text not null references public.temporadas (id) on delete restrict,
  posicion_desde_cola smallint not null check (posicion_desde_cola between 1 and 60),
  importe_cent        integer not null check (importe_cent >= 0),
  primary key (temporada_id, posicion_desde_cola)
);
comment on table public.tramos_penalizacion is 'Regla de penalización versionada por temporada: 1 = último.';

create table public.jornadas (
  temporada_id text not null references public.temporadas (id) on delete restrict,
  numero       smallint not null check (numero >= 1),
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'publicada')),
  origen       text check (origen in ('historico', 'calculado')),
  regla_id     text,
  publicada_en timestamptz,
  actualizada_en timestamptz not null default now(),
  primary key (temporada_id, numero),
  constraint jornada_publicada_coherente check (
    (estado = 'publicada') = (origen is not null) and (estado = 'publicada') = (publicada_en is not null)
  ),
  constraint jornada_calculada_con_regla check (origen is distinct from 'calculado' or regla_id is not null)
);

create table public.puntuaciones (
  temporada_id    text not null,
  jornada         smallint not null,
  participante_id text not null,
  -- D7: decimal exacto equivalente a NUMERIC(10,2), pero RECHAZA más de 2 decimales en lugar de redondear.
  puntos          numeric not null check (puntos = round(puntos, 2) and abs(puntos) < 100000000),
  primary key (temporada_id, jornada, participante_id),
  foreign key (temporada_id, jornada) references public.jornadas (temporada_id, numero) on delete restrict,
  foreign key (temporada_id, participante_id)
    references public.temporada_participantes (temporada_id, participante_id) on delete restrict
);
comment on table public.puntuaciones is 'Puntos por jornada (D7: decimal exacto, máx. 2 decimales y 8 cifras enteras, con signo). Sin fila = dato desconocido.';

create table public.penalizaciones (
  temporada_id    text not null,
  jornada         smallint not null,
  participante_id text not null,
  importe_cent    integer not null check (importe_cent > 0),
  posicion_desde  smallint check (posicion_desde >= 1),
  posicion_hasta  smallint check (posicion_hasta >= 1),
  primary key (temporada_id, jornada, participante_id),
  foreign key (temporada_id, jornada) references public.jornadas (temporada_id, numero) on delete restrict,
  foreign key (temporada_id, participante_id)
    references public.temporada_participantes (temporada_id, participante_id) on delete restrict,
  constraint penalizacion_posiciones check (posicion_desde is null or posicion_hasta >= posicion_desde)
);
comment on table public.penalizaciones is 'Instantánea de penalizaciones al publicar (A3). Las históricas se conservan tal cual (D3).';

create table public.pagos (
  id              bigint generated always as identity primary key,
  temporada_id    text not null,
  participante_id text not null,
  importe_cent    integer not null check (importe_cent > 0),
  fecha           date not null default current_date,
  creado_en       timestamptz not null default now(),
  foreign key (temporada_id, participante_id)
    references public.temporada_participantes (temporada_id, participante_id) on delete restrict
);
comment on table public.pagos is 'Pagos al cierre de temporada. Públicos (D4); las notas van en private.notas_pago.';

create index puntuaciones_participante_idx on public.puntuaciones (temporada_id, participante_id);
create index penalizaciones_participante_idx on public.penalizaciones (temporada_id, participante_id);
create index pagos_temporada_participante_idx on public.pagos (temporada_id, participante_id);
create index temporada_participantes_participante_idx on public.temporada_participantes (participante_id);

-- -------------------------------------------------------------------------------------
-- Tablas privadas
-- -------------------------------------------------------------------------------------
create table private.administradores (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);
comment on table private.administradores is 'Usuarios de Supabase Auth con permiso de escritura (solo Mario). Se inserta a mano.';

create table private.auditoria (
  id            bigint generated always as identity primary key,
  tabla         text not null,
  accion        text not null,
  clave         jsonb,
  fila_anterior jsonb,
  fila_nueva    jsonb,
  usuario       uuid,
  rol           text not null,
  fecha         timestamptz not null default now()
);
create index auditoria_fecha_idx on private.auditoria (fecha desc);

create table private.notas_pago (
  pago_id bigint primary key references public.pagos (id) on delete cascade,
  nota    text not null check (char_length(nota) <= 500)
);

-- -------------------------------------------------------------------------------------
-- Autorización
-- -------------------------------------------------------------------------------------
-- true solo si quien llama es un administrador registrado Y su sesión tiene MFA (aal2).
-- SECURITY DEFINER para leer private.administradores sin concederla; sin parámetros: no es un oráculo.
create function private.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
     and coalesce((select auth.jwt() ->> 'role') = 'authenticated', false)
     and coalesce(((select auth.jwt() ->> 'is_anonymous')::boolean) is not true, true)
     and exists (select 1 from private.administradores a where a.user_id = (select auth.uid()));
$$;
revoke all on function private.es_admin() from public, anon;
grant execute on function private.es_admin() to authenticated;

-- -------------------------------------------------------------------------------------
-- Invariantes (triggers de validación). Se ejecutan con los privilegios del invocador.
-- -------------------------------------------------------------------------------------
-- Ninguna escritura sobre datos deportivos de una temporada cerrada.
create function private.exigir_temporada_activa()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_temporada text := case when tg_op = 'DELETE' then old.temporada_id else new.temporada_id end;
  v_estado text;
begin
  select estado into v_estado from public.temporadas where id = v_temporada;
  if v_estado = 'cerrada' then
    raise exception 'La temporada % está cerrada: no se pueden modificar sus datos deportivos', v_temporada
      using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and old.temporada_id is distinct from new.temporada_id then
    raise exception 'No se puede mover un registro a otra temporada' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create function private.validar_jornada()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_total smallint;
begin
  select jornadas_total into v_total from public.temporadas where id = new.temporada_id;
  if new.numero > v_total then
    raise exception 'La jornada % supera las % jornadas de la temporada', new.numero, v_total using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' then
    if old.origen = 'historico' and new.origen is distinct from 'historico' then
      raise exception 'La jornada % es histórica y no puede cambiar de origen (D3)', new.numero using errcode = 'P0001';
    end if;
    if old.numero <> new.numero then
      raise exception 'No se puede renumerar una jornada' using errcode = 'P0001';
    end if;
  end if;
  new.actualizada_en := now();
  return new;
end;
$$;

-- La suma de penalizaciones de una jornada no puede superar la suma de tramos de su temporada.
create function private.validar_suma_penalizaciones()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_temporada text := case when tg_op = 'DELETE' then old.temporada_id else new.temporada_id end;
  v_jornada smallint := case when tg_op = 'DELETE' then old.jornada else new.jornada end;
  v_suma bigint;
  v_max bigint;
begin
  select coalesce(sum(importe_cent), 0) into v_suma
    from public.penalizaciones where temporada_id = v_temporada and jornada = v_jornada;
  select coalesce(sum(importe_cent), 0) into v_max
    from public.tramos_penalizacion where temporada_id = v_temporada;
  if v_suma > v_max then
    raise exception 'J%: las penalizaciones suman % céntimos y el máximo es %', v_jornada, v_suma, v_max
      using errcode = 'P0001';
  end if;
  return null;
end;
$$;

-- Las penalizaciones solo cuelgan de jornadas publicadas; las puntuaciones también.
create function private.exigir_jornada_publicada()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_estado text;
begin
  select estado into v_estado from public.jornadas where temporada_id = new.temporada_id and numero = new.jornada;
  if v_estado is distinct from 'publicada' then
    raise exception 'J% no está publicada', new.jornada using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Pagos: solo con la temporada cerrada.
create function private.validar_pago()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_estado text;
begin
  select estado into v_estado from public.temporadas
   where id = case when tg_op = 'DELETE' then old.temporada_id else new.temporada_id end;
  if v_estado is distinct from 'cerrada' then
    raise exception 'Los pagos solo se registran con la temporada cerrada' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- Plantilla: no se añaden ni quitan participantes en una temporada cerrada; la baja es solo desactivación.
create function private.validar_plantilla()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'No se elimina a nadie de la plantilla: desactívalo (D6/D8)' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and old.participante_id <> new.participante_id then
    raise exception 'No se puede cambiar el participante de una fila de plantilla' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and old.activo and not new.activo and new.desactivado_en is null then
    new.desactivado_en := now();
  end if;
  if tg_op = 'UPDATE' and new.activo then
    new.desactivado_en := null;
    new.motivo_baja := null;
  end if;
  return new;
end;
$$;

-- Cierre de temporada: el campeón lo determina la base de datos, nunca el cliente.
-- Requiere todas las jornadas publicadas con puntos de toda la plantilla y un líder único (D2 pendiente).
create function private.validar_temporada()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_publicadas int;
  v_sin_puntos int;
  v_max numeric;
  v_lideres text[];
  v_plantilla int;
begin
  if tg_op = 'UPDATE' and old.estado = 'cerrada' then
    if new.estado = 'activa' then
      if exists (select 1 from public.pagos where temporada_id = old.id) then
        raise exception 'No se puede reabrir una temporada con pagos registrados' using errcode = 'P0001';
      end if;
      new.campeon_id := null;
      new.cerrada_en := null;
      return new;
    end if;
    if new.campeon_id is distinct from old.campeon_id or new.jornadas_total <> old.jornadas_total
       or new.regla_id <> old.regla_id or new.redondeo_multiplo_cent <> old.redondeo_multiplo_cent then
      raise exception 'La temporada % está cerrada', old.id using errcode = 'P0001';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' and new.estado = 'cerrada' then
    raise exception 'Una temporada se crea activa' using errcode = 'P0001';
  end if;

  if new.estado = 'activa' then
    if new.campeon_id is not null then
      raise exception 'El campeón solo se asigna al cerrar (sin desempate definido, D2)' using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- Transición activa -> cerrada
  select count(*) into v_plantilla from public.temporada_participantes where temporada_id = new.id;
  select count(*) into v_publicadas from public.jornadas where temporada_id = new.id and estado = 'publicada';
  if v_publicadas < new.jornadas_total then
    raise exception 'jornadas_pendientes: % de % publicadas', v_publicadas, new.jornadas_total using errcode = 'P0001';
  end if;
  select count(*) into v_sin_puntos
    from public.jornadas j
   where j.temporada_id = new.id
     and (select count(*) from public.puntuaciones p where p.temporada_id = j.temporada_id and p.jornada = j.numero)
         < v_plantilla;
  if v_sin_puntos > 0 then
    raise exception 'jornadas_sin_puntos: % jornadas sin puntos completos', v_sin_puntos using errcode = 'P0001';
  end if;
  with totales as (
    select participante_id, sum(puntos) as total
      from public.puntuaciones where temporada_id = new.id group by participante_id
  )
  select max(total) into v_max from totales;
  select array_agg(participante_id order by participante_id) into v_lideres
    from (select participante_id, sum(puntos) as total from public.puntuaciones
           where temporada_id = new.id group by participante_id) t
   where t.total = v_max;
  if array_length(v_lideres, 1) is distinct from 1 then
    raise exception 'empate_en_cabeza: % (desempate pendiente, D2)', array_to_string(v_lideres, ', ')
      using errcode = 'P0001';
  end if;
  new.campeon_id := v_lideres[1];
  new.cerrada_en := now();
  return new;
end;
$$;

-- Tramos: no se tocan en temporadas cerradas.
create trigger temporadas_validar before insert or update on public.temporadas
  for each row execute function private.validar_temporada();
create trigger plantilla_validar before insert or update or delete on public.temporada_participantes
  for each row execute function private.validar_plantilla();
create trigger plantilla_temporada_activa before insert or delete on public.temporada_participantes
  for each row execute function private.exigir_temporada_activa();
create trigger tramos_temporada_activa before insert or update or delete on public.tramos_penalizacion
  for each row execute function private.exigir_temporada_activa();
create trigger jornadas_temporada_activa before insert or update or delete on public.jornadas
  for each row execute function private.exigir_temporada_activa();
create trigger jornadas_validar before insert or update on public.jornadas
  for each row execute function private.validar_jornada();
create trigger puntuaciones_temporada_activa before insert or update or delete on public.puntuaciones
  for each row execute function private.exigir_temporada_activa();
create trigger puntuaciones_jornada_publicada before insert or update on public.puntuaciones
  for each row execute function private.exigir_jornada_publicada();
create trigger penalizaciones_temporada_activa before insert or update or delete on public.penalizaciones
  for each row execute function private.exigir_temporada_activa();
create trigger penalizaciones_jornada_publicada before insert or update on public.penalizaciones
  for each row execute function private.exigir_jornada_publicada();
create constraint trigger penalizaciones_suma after insert or update on public.penalizaciones
  deferrable initially deferred
  for each row execute function private.validar_suma_penalizaciones();
create trigger pagos_validar before insert or update or delete on public.pagos
  for each row execute function private.validar_pago();

-- -------------------------------------------------------------------------------------
-- Auditoría: toda escritura en public queda registrada en private.auditoria.
-- -------------------------------------------------------------------------------------
create function private.registrar_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.auditoria (tabla, accion, fila_anterior, fila_nueva, usuario, rol)
  values (
    tg_table_name,
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    (select auth.uid()),
    coalesce((select auth.jwt() ->> 'role'), session_user)
  );
  return null;
end;
$$;
revoke all on function private.registrar_auditoria() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['participantes', 'temporadas', 'temporada_participantes', 'tramos_penalizacion',
                           'jornadas', 'puntuaciones', 'penalizaciones', 'pagos']
  loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function private.registrar_auditoria()',
      t || '_auditoria', t);
  end loop;
end;
$$;
create trigger notas_pago_auditoria after insert or update or delete on private.notas_pago
  for each row execute function private.registrar_auditoria();

-- -------------------------------------------------------------------------------------
-- Vistas (security_invoker: respetan RLS de las tablas)
-- -------------------------------------------------------------------------------------
create view public.v_economia
with (security_invoker = on)
as
with pen as (
  select p.temporada_id, p.participante_id, sum(p.importe_cent)::bigint as penalizado_cent, count(*)::int as jornadas_penalizado
    from public.penalizaciones p
    join public.jornadas j on j.temporada_id = p.temporada_id and j.numero = p.jornada and j.estado = 'publicada'
   group by p.temporada_id, p.participante_id
), pag as (
  select temporada_id, participante_id, sum(importe_cent)::bigint as pagado_cent
    from public.pagos group by temporada_id, participante_id
), base as (
  select tp.temporada_id, tp.participante_id, coalesce(tp.alias, pa.nombre) as nombre, pa.iniciales, tp.activo,
         coalesce(pen.penalizado_cent, 0) as penalizado_cent,
         coalesce(pen.jornadas_penalizado, 0) as jornadas_penalizado,
         case when t.estado = 'cerrada' and t.campeon_id = tp.participante_id
              then coalesce(pen.penalizado_cent, 0) else 0 end as exento_cent,
         coalesce(pag.pagado_cent, 0) as pagado_cent
    from public.temporada_participantes tp
    join public.temporadas t on t.id = tp.temporada_id
    join public.participantes pa on pa.id = tp.participante_id
    left join pen on pen.temporada_id = tp.temporada_id and pen.participante_id = tp.participante_id
    left join pag on pag.temporada_id = tp.temporada_id and pag.participante_id = tp.participante_id
)
select temporada_id, participante_id, nombre, iniciales, activo,
       penalizado_cent, jornadas_penalizado, exento_cent,
       penalizado_cent - exento_cent as exigible_cent,
       pagado_cent,
       greatest(penalizado_cent - exento_cent - pagado_cent, 0) as pendiente_cent,
       greatest(pagado_cent - (penalizado_cent - exento_cent), 0) as exceso_cent
  from base;
comment on view public.v_economia is 'Economía por participante y temporada (penalizado, exento, exigible, pagado, pendiente).';

create view public.v_bote
with (security_invoker = on)
as
select temporada_id,
       sum(penalizado_cent)::bigint as penalizado_cent,
       sum(exento_cent)::bigint     as exento_cent,
       sum(exigible_cent)::bigint   as exigible_cent,
       sum(pagado_cent)::bigint     as recaudado_cent,
       sum(pendiente_cent)::bigint  as pendiente_cent,
       sum(exceso_cent)::bigint     as exceso_cent
  from public.v_economia
 group by temporada_id;
comment on view public.v_bote is 'Totales reales por temporada. recaudado_cent = presupuesto efectivo para la cena. Las previsiones se calculan en el cliente.';

-- -------------------------------------------------------------------------------------
-- RPC de escritura (SECURITY INVOKER: las protege RLS; atómicas)
-- -------------------------------------------------------------------------------------
-- Publica o reedita una jornada calculada. Las penalizaciones las calcula el motor JS (vista previa
-- que revisa el administrador) y la base de datos valida su coherencia.
-- p_puntuaciones: [{"participante_id": "mario", "puntos": 12.5}, ...]
-- p_penalizaciones: [{"participante_id": "jaco", "importe_cent": 500, "posicion_desde": 12, "posicion_hasta": 12}, ...]
create function public.publicar_jornada(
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
  if jsonb_typeof(p_penalizaciones) is distinct from 'array' then
    raise exception 'p_penalizaciones debe ser una lista' using errcode = 'P0001';
  end if;

  insert into public.jornadas (temporada_id, numero, estado, origen, regla_id, publicada_en)
  values (p_temporada, p_numero, 'publicada', 'calculado', p_regla_id, now())
  on conflict (temporada_id, numero) do update
     set estado = 'publicada', origen = 'calculado', regla_id = excluded.regla_id, publicada_en = now();

  delete from public.penalizaciones where temporada_id = p_temporada and jornada = p_numero;
  delete from public.puntuaciones where temporada_id = p_temporada and jornada = p_numero;

  insert into public.puntuaciones (temporada_id, jornada, participante_id, puntos)
  select p_temporada, p_numero, e ->> 'participante_id', (e ->> 'puntos')::numeric
    from jsonb_array_elements(p_puntuaciones) e;

  insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent, posicion_desde, posicion_hasta)
  select p_temporada, p_numero, e ->> 'participante_id', (e ->> 'importe_cent')::integer,
         (e ->> 'posicion_desde')::smallint, (e ->> 'posicion_hasta')::smallint
    from jsonb_array_elements(p_penalizaciones) e;
end;
$$;

-- Importa las penalizaciones históricas de una jornada SIN puntos (D3).
-- p_penalizaciones: [{"participante_id": "adri", "importe_cent": 500}, ...]
create function public.importar_jornada_historica(p_temporada text, p_numero smallint, p_penalizaciones jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.es_admin()) then
    raise exception 'Operación reservada al administrador con MFA' using errcode = '42501';
  end if;
  if exists (select 1 from public.jornadas where temporada_id = p_temporada and numero = p_numero and estado = 'publicada') then
    raise exception 'J% ya está publicada: el histórico no se sobrescribe', p_numero using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_penalizaciones) is distinct from 'array' or jsonb_array_length(p_penalizaciones) = 0 then
    raise exception 'p_penalizaciones debe ser una lista no vacía' using errcode = 'P0001';
  end if;
  insert into public.jornadas (temporada_id, numero, estado, origen, publicada_en)
  values (p_temporada, p_numero, 'publicada', 'historico', now())
  on conflict (temporada_id, numero) do update set estado = 'publicada', origen = 'historico', publicada_en = now();
  insert into public.penalizaciones (temporada_id, jornada, participante_id, importe_cent)
  select p_temporada, p_numero, e ->> 'participante_id', (e ->> 'importe_cent')::integer
    from jsonb_array_elements(p_penalizaciones) e;
end;
$$;

-- Añade (o corrige) los puntos de una jornada histórica sin tocar sus penalizaciones (D3).
create function public.anadir_puntos_historicos(p_temporada text, p_numero smallint, p_puntuaciones jsonb)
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
  delete from public.puntuaciones where temporada_id = p_temporada and jornada = p_numero;
  insert into public.puntuaciones (temporada_id, jornada, participante_id, puntos)
  select p_temporada, p_numero, e ->> 'participante_id', (e ->> 'puntos')::numeric
    from jsonb_array_elements(p_puntuaciones) e;
end;
$$;

-- -------------------------------------------------------------------------------------
-- RLS y privilegios
-- -------------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['participantes', 'temporadas', 'temporada_participantes', 'tramos_penalizacion',
                           'jornadas', 'puntuaciones', 'penalizaciones', 'pagos']
  loop
    execute format('alter table public.%I enable row level security', t);
    -- Supabase concede por defecto ALL a anon/authenticated en public: se revoca y se concede lo mínimo.
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_lectura_publica', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select private.es_admin()))', t || '_admin_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select private.es_admin())) with check ((select private.es_admin()))', t || '_admin_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select private.es_admin()))', t || '_admin_delete', t);
  end loop;
end;
$$;

-- Sin truncate para nadie que entre por la API (TRUNCATE no pasa por RLS).
revoke truncate on all tables in schema public from anon, authenticated;

-- Vistas: solo lectura.
revoke all on public.v_economia, public.v_bote from public, anon, authenticated;
grant select on public.v_economia, public.v_bote to anon, authenticated;

-- Funciones RPC: nunca anon.
revoke all on function public.publicar_jornada(text, smallint, jsonb, jsonb, text) from public, anon;
revoke all on function public.importar_jornada_historica(text, smallint, jsonb) from public, anon;
revoke all on function public.anadir_puntos_historicos(text, smallint, jsonb) from public, anon;
grant execute on function public.publicar_jornada(text, smallint, jsonb, jsonb, text) to authenticated;
grant execute on function public.importar_jornada_historica(text, smallint, jsonb) to authenticated;
grant execute on function public.anadir_puntos_historicos(text, smallint, jsonb) to authenticated;

-- Funciones internas de private: nadie de la API las ejecuta directamente.
revoke all on function private.exigir_temporada_activa() from public, anon, authenticated;
revoke all on function private.validar_jornada() from public, anon, authenticated;
revoke all on function private.validar_suma_penalizaciones() from public, anon, authenticated;
revoke all on function private.exigir_jornada_publicada() from public, anon, authenticated;
revoke all on function private.validar_pago() from public, anon, authenticated;
revoke all on function private.validar_plantilla() from public, anon, authenticated;
revoke all on function private.validar_temporada() from public, anon, authenticated;

-- Tablas privadas: RLS activado; solo notas_pago accesible al administrador (a través de su sesión).
alter table private.administradores enable row level security;
alter table private.auditoria enable row level security;
alter table private.notas_pago enable row level security;
revoke all on all tables in schema private from public, anon, authenticated;
grant select, insert, update, delete on private.notas_pago to authenticated;
create policy notas_pago_admin on private.notas_pago for all to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));

-- Futuras tablas/funciones en public no heredan permisos amplios para anon.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon, public;
alter default privileges in schema private revoke all on tables from anon, authenticated, public;
alter default privileges in schema private revoke all on functions from anon, authenticated, public;
