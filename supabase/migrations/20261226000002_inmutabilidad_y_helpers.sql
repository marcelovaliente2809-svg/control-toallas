-- Inmutabilidad (§2.4 regla 1) y funciones auxiliares de acceso (§2.4 regla 5).

-- ---------------------------------------------------------------------------
-- rol_actual(): rol del usuario autenticado, o null si no hay sesión, no tiene
-- perfil o está desactivado. "rol_actual() is not null" equivale a "usuario activo".
-- El rol se lee SIEMPRE de la base, nunca del cliente ni del JWT.
-- SECURITY DEFINER para poder leer perfiles sin disparar RLS (evita recursión).
-- ---------------------------------------------------------------------------
create function public.rol_actual()
returns public.rol
language sql
stable
security definer
set search_path = ''
as $$
  select p.rol
  from public.perfiles p
  where p.id = (select auth.uid()) and p.activo
$$;

-- ---------------------------------------------------------------------------
-- Triggers de solo inserción. Se disparan también para service_role y para el
-- dueño de la tabla (los triggers no dependen de RLS ni de privilegios).
-- ---------------------------------------------------------------------------
create function public.bloquear_modificacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception
    'La tabla % es de solo inserción: no se permite % (para corregir un movimiento use revertir_movimiento).',
    tg_table_name, tg_op
    using errcode = 'restrict_violation';
end;
$$;

-- movimientos: nunca se edita ni se borra
create trigger movimientos_solo_insercion
  before update or delete on public.movimientos
  for each row execute function public.bloquear_modificacion();

create trigger movimientos_sin_truncate
  before truncate on public.movimientos
  for each statement execute function public.bloquear_modificacion();

-- conteos aprobados: congelados
create function public.bloquear_conteo_aprobado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.estado = 'aprobado' then
    raise exception 'El conteo % ya fue aprobado y no se puede modificar ni borrar.', old.id
      using errcode = 'restrict_violation';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger conteos_aprobados_inmutables
  before update or delete on public.conteos
  for each row execute function public.bloquear_conteo_aprobado();

-- líneas de conteos aprobados: congeladas (también al insertar líneas nuevas)
create function public.bloquear_lineas_conteo_aprobado()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_conteo_id uuid := case when tg_op = 'INSERT' then new.conteo_id else old.conteo_id end;
begin
  if exists (select 1 from public.conteos c where c.id = v_conteo_id and c.estado = 'aprobado') then
    raise exception 'El conteo % ya fue aprobado: sus líneas no se pueden modificar.', v_conteo_id
      using errcode = 'restrict_violation';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger conteo_lineas_de_aprobados_inmutables
  before insert or update or delete on public.conteo_lineas
  for each row execute function public.bloquear_lineas_conteo_aprobado();
