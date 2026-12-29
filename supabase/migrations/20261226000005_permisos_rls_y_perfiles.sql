-- Privilegios, RLS y alta de perfiles (§2.4 reglas 1, 2 y 5; §3).
--
-- Defensa en capas para que nadie edite ni borre movimientos:
--   1. Los roles de la API (anon, authenticated) NO tienen INSERT/UPDATE/DELETE/TRUNCATE
--      sobre ninguna tabla. Solo SELECT. Las escrituras pasan por las funciones RPC.
--   2. RLS activo, con políticas de SELECT solo para usuarios activos y políticas
--      explícitas que niegan INSERT/UPDATE/DELETE sobre movimientos.
--   3. Triggers (migración 2) que bloquean UPDATE/DELETE/TRUNCATE incluso a service_role.

-- ---------------------------------------------------------------------------
-- Privilegios: partir de cero y conceder solo lo necesario
-- ---------------------------------------------------------------------------
-- Lo que se cree en el futuro en public tampoco queda abierto por defecto.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant select on
  public.perfiles,
  public.tipos_toalla,
  public.causas,
  public.conteos,
  public.conteo_lineas,
  public.perdidas_historicas,
  public.v_saldos,
  public.v_movimientos
to authenticated;

-- movimientos: SELECT por columna, sin costo_unitario (los costos solo salen por
-- v_movimientos, que los oculta a housekeeping).
grant select (
  id, creado_en, lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, causa_id,
  proveedor, documento_ref, nota, fecha_movimiento, conteo_id, revierte_id, creado_por
) on public.movimientos to authenticated;

-- Funciones que la app puede llamar. Las internas (_costo_promedio, _saldo_minimo,
-- triggers) quedan sin EXECUTE para anon y authenticated.
grant execute on function public.rol_actual() to authenticated;
grant execute on function public.saldo_al(timestamptz) to authenticated;
grant execute on function public.costo_promedio(uuid, timestamptz) to authenticated;
grant execute on function public.registrar_lote(
  public.tipo_movimiento, jsonb, timestamptz, uuid, public.ubicacion, text, text, text
) to authenticated;
grant execute on function public.revertir_movimiento(uuid, text) to authenticated;
grant execute on function public.actualizar_perfil(uuid, text, public.rol, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.perfiles            enable row level security;
alter table public.tipos_toalla        enable row level security;
alter table public.causas              enable row level security;
alter table public.conteos             enable row level security;
alter table public.conteo_lineas       enable row level security;
alter table public.movimientos         enable row level security;
alter table public.perdidas_historicas enable row level security;

-- Cada usuario ve su propio perfil aunque esté desactivado (para poder avisarle);
-- los usuarios activos ven los demás (nombre y rol, para mostrar quién hizo cada movimiento).
create policy perfiles_select on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.rol_actual()) is not null);

create policy tipos_toalla_select on public.tipos_toalla
  for select to authenticated
  using ((select public.rol_actual()) is not null);

create policy causas_select on public.causas
  for select to authenticated
  using ((select public.rol_actual()) is not null);

create policy conteos_select on public.conteos
  for select to authenticated
  using ((select public.rol_actual()) is not null);

create policy conteo_lineas_select on public.conteo_lineas
  for select to authenticated
  using ((select public.rol_actual()) is not null);

-- Histórico de pérdidas: solo compras y admin (§3). Lleva montos.
create policy perdidas_historicas_select on public.perdidas_historicas
  for select to authenticated
  using ((select public.rol_actual()) in ('compras', 'admin'));

-- movimientos: lectura para usuarios activos; escritura NEGADA de forma explícita.
-- (Los INSERT los hacen las funciones SECURITY DEFINER, que corren como dueño de la tabla.)
create policy movimientos_select on public.movimientos
  for select to authenticated
  using ((select public.rol_actual()) is not null);

create policy movimientos_sin_insert on public.movimientos
  for insert to authenticated
  with check (false);

create policy movimientos_sin_update on public.movimientos
  for update to authenticated
  using (false) with check (false);

create policy movimientos_sin_delete on public.movimientos
  for delete to authenticated
  using (false);

-- ---------------------------------------------------------------------------
-- Alta de perfiles. NO hay registro público: los usuarios los crea el admin con la
-- API de administración (service_role). Este trigger crea su perfil.
--   * El rol se lee de raw_app_meta_data, que solo puede escribir la API de admin
--     (un usuario no puede modificar su propio app_metadata).
--   * Sin rol explícito, el perfil nace como 'housekeeping' (el de menos privilegios).
--     El primer admin se promueve a mano; ver README.
-- ---------------------------------------------------------------------------
create function public.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, rol, activo)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data->>'nombre'), ''), split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_app_meta_data->>'rol', ''), 'housekeeping')::public.rol,
    true
  );
  return new;
end;
$$;

revoke all on function public.crear_perfil_de_usuario() from public, anon, authenticated;

create trigger al_crear_usuario_crear_perfil
  after insert on auth.users
  for each row execute function public.crear_perfil_de_usuario();
