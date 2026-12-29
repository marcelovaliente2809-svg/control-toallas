-- Escritura de catálogos (PLAN.md §3: tipos de toalla y causas, solo admin).
-- Las tablas siguen sin INSERT/UPDATE/DELETE para la API: esta es la única vía.
-- No hay borrado: se desactivan, para conservar la historia.

-- ---------------------------------------------------------------------------
-- guardar_tipo_toalla: sin p_id crea (al final de la lista); con p_id renombra
-- y activa o desactiva.
-- ---------------------------------------------------------------------------
create function public.guardar_tipo_toalla(
  p_nombre  text,
  p_id      uuid default null,
  p_activo  boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_id     uuid;
begin
  if public.rol_actual() is distinct from 'admin' then
    raise exception 'Solo el admin puede modificar los tipos de toalla.' using errcode = 'insufficient_privilege';
  end if;
  if length(v_nombre) = 0 then
    raise exception 'El nombre es obligatorio.';
  end if;
  if p_activo is null then
    raise exception 'Indica si el tipo está activo.';
  end if;

  -- Serializa las escrituras del catálogo (nombres repetidos y orden)
  lock table public.tipos_toalla in share row exclusive mode;

  if exists (
    select 1 from public.tipos_toalla t
    where lower(t.nombre) = lower(v_nombre) and t.id is distinct from p_id
  ) then
    raise exception 'Ya existe un tipo de toalla llamado «%».', v_nombre;
  end if;

  if p_id is null then
    insert into public.tipos_toalla (nombre, orden, activo)
    values (v_nombre, (select coalesce(max(t.orden), 0) + 1 from public.tipos_toalla t), p_activo)
    returning id into v_id;
  else
    update public.tipos_toalla t
       set nombre = v_nombre, activo = p_activo
     where t.id = p_id
    returning t.id into v_id;
    if v_id is null then
      raise exception 'El tipo de toalla no existe.';
    end if;
  end if;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- mover_tipo_toalla: sube (-1) o baja (1) un tipo en la lista. Renumera 1..n.
-- ---------------------------------------------------------------------------
create function public.mover_tipo_toalla(p_id uuid, p_direccion int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids   uuid[];
  v_desde int;
  v_hasta int;
begin
  if public.rol_actual() is distinct from 'admin' then
    raise exception 'Solo el admin puede modificar los tipos de toalla.' using errcode = 'insufficient_privilege';
  end if;
  if p_direccion is null or p_direccion not in (-1, 1) then
    raise exception 'La dirección debe ser -1 (subir) o 1 (bajar).';
  end if;

  lock table public.tipos_toalla in share row exclusive mode;

  select array_agg(t.id order by t.orden, t.nombre) into v_ids from public.tipos_toalla t;
  v_desde := array_position(v_ids, p_id);
  if v_desde is null then
    raise exception 'El tipo de toalla no existe.';
  end if;

  v_hasta := v_desde + p_direccion;
  if v_hasta >= 1 and v_hasta <= array_length(v_ids, 1) then
    v_ids[v_desde] := v_ids[v_hasta];
    v_ids[v_hasta] := p_id;
  end if;

  update public.tipos_toalla t
     set orden = array_position(v_ids, t.id)
   where t.id = any (v_ids);
end;
$$;

-- ---------------------------------------------------------------------------
-- guardar_causa: sin p_id crea (p_aplica_a obligatorio); con p_id renombra y
-- activa o desactiva. No se cambia aplica_a: reclasificaría movimientos pasados.
-- ---------------------------------------------------------------------------
create function public.guardar_causa(
  p_nombre    text,
  p_id        uuid default null,
  p_aplica_a  public.tipo_movimiento default null,
  p_activo    boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_aplica public.tipo_movimiento := p_aplica_a;
  v_id     uuid;
begin
  if public.rol_actual() is distinct from 'admin' then
    raise exception 'Solo el admin puede modificar las causas.' using errcode = 'insufficient_privilege';
  end if;
  if length(v_nombre) = 0 then
    raise exception 'El nombre es obligatorio.';
  end if;
  if p_activo is null then
    raise exception 'Indica si la causa está activa.';
  end if;

  lock table public.causas in share row exclusive mode;

  if p_id is null then
    if v_aplica is null or v_aplica not in ('baja', 'perdida') then
      raise exception 'Indica si la causa es de baja o de pérdida.';
    end if;
  else
    select c.aplica_a into v_aplica from public.causas c where c.id = p_id;
    if not found then
      raise exception 'La causa no existe.';
    end if;
    if p_aplica_a is not null and p_aplica_a <> v_aplica then
      raise exception 'No se puede cambiar si una causa es de baja o de pérdida. Desactívala y crea otra.';
    end if;
  end if;

  if exists (
    select 1 from public.causas c
    where lower(c.nombre) = lower(v_nombre) and c.aplica_a = v_aplica and c.id is distinct from p_id
  ) then
    raise exception 'Ya existe una causa llamada «%».', v_nombre;
  end if;

  if p_id is null then
    insert into public.causas (nombre, aplica_a, activo)
    values (v_nombre, v_aplica, p_activo)
    returning id into v_id;
  else
    update public.causas c set nombre = v_nombre, activo = p_activo where c.id = p_id;
    v_id := p_id;
  end if;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privilegios. El EXECUTE para PUBLIC es un valor por defecto global: el
-- "alter default privileges in schema public" anterior no lo quita.
-- ---------------------------------------------------------------------------
revoke all on function public.guardar_tipo_toalla(text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.mover_tipo_toalla(uuid, int) from public, anon, authenticated;
revoke all on function public.guardar_causa(text, uuid, public.tipo_movimiento, boolean) from public, anon, authenticated;

grant execute on function public.guardar_tipo_toalla(text, uuid, boolean) to authenticated;
grant execute on function public.mover_tipo_toalla(uuid, int) to authenticated;
grant execute on function public.guardar_causa(text, uuid, public.tipo_movimiento, boolean) to authenticated;
