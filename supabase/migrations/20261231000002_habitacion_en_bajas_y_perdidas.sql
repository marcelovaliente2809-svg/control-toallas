-- Habitación en bajas y pérdidas (PLAN.md §2.4 regla 8). Cada causa puede marcarse como
-- "requiere habitación"; entonces registrar_lote la exige. Se escribe libre: el hotel no
-- tiene una lista fija de habitaciones.

alter table public.causas
  add column requiere_habitacion boolean not null default false;

-- Robo por un cliente. Si alguien borró o renombró la causa inicial, se crea de nuevo
-- para que siempre quede una marcada. No reactiva una causa desactivada.
insert into public.causas (nombre, aplica_a, requiere_habitacion)
values ('Huésped se la llevó', 'perdida', true)
on conflict (nombre, aplica_a) do update set requiere_habitacion = true;

-- Los movimientos anteriores quedan sin habitación: no se editan. Por eso el CHECK no la
-- exige; solo limita dónde puede ir y qué forma tiene (1 a 20 caracteres, sin espacios
-- en los extremos).
alter table public.movimientos
  add column habitacion text,
  add constraint movimientos_habitacion_valida check (
    habitacion is null
    or (tipo in ('baja', 'perdida') and habitacion ~ '^\S(.{0,18}\S)?$')
  );

grant select (habitacion) on public.movimientos to authenticated;

-- habitacion va al final: create or replace view solo permite agregar columnas.
create or replace view public.v_movimientos
with (security_barrier = true) as
select
  m.id,
  m.creado_en,
  m.lote_id,
  m.tipo,
  m.tipo_toalla_id,
  m.cantidad,
  m.origen,
  m.destino,
  m.causa_id,
  case when public.rol_actual() in ('compras', 'admin') then m.costo_unitario end as costo_unitario,
  m.proveedor,
  m.documento_ref,
  m.nota,
  m.fecha_movimiento,
  m.conteo_id,
  m.revierte_id,
  (select r.id from public.movimientos r where r.revierte_id = m.id) as revertido_por_id,
  m.creado_por,
  m.recepcion_id,
  case when public.rol_actual() in ('compras', 'admin') then coalesce(k.costo_unitario, m.costo_unitario) end
    as costo_vigente,
  m.habitacion
from public.movimientos m
left join public._costos_corregidos k
  on k.recepcion_id = m.recepcion_id and k.tipo_toalla_id = m.tipo_toalla_id
where public.rol_actual() is not null;

-- ---------------------------------------------------------------------------
-- registrar_lote: recibe p_habitacion. Cambia la firma, así que se borra la anterior.
-- ---------------------------------------------------------------------------
drop function public.registrar_lote(
  public.tipo_movimiento, jsonb, timestamptz, uuid, public.ubicacion, text
);

create function public.registrar_lote(
  p_tipo       public.tipo_movimiento,
  p_lineas     jsonb,
  p_fecha      timestamptz default null,
  p_causa_id   uuid default null,
  p_origen     public.ubicacion default null,
  p_nota       text default null,
  p_habitacion text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol      public.rol := public.rol_actual();
  v_uid      uuid := (select auth.uid());
  v_fecha    timestamptz := coalesce(p_fecha, now());
  v_origen   public.ubicacion;
  v_destino  public.ubicacion;
  v_lote     uuid := gen_random_uuid();
  v_causa    public.causas;
  v_habitacion text := nullif(regexp_replace(p_habitacion, '^\s+|\s+$', '', 'g'), '');
  v_linea    record;
  v_previo   uuid;
  v_costo    numeric(12, 2);
  v_nombre   text;
  v_activo   boolean;
  v_saldo    int;
  v_min      int;
begin
  -- Usuario activo
  if v_rol is null then
    raise exception 'Tu usuario no tiene acceso o está desactivado.' using errcode = 'insufficient_privilege';
  end if;

  -- Permisos por tipo (§3)
  if p_tipo = 'ajuste' then
    raise exception 'Los ajustes solo se crean al aprobar un conteo.' using errcode = 'insufficient_privilege';
  elsif p_tipo = 'compra' then
    raise exception 'Las compras no se registran directo: crea una orden de compra y registra lo recibido.';
  elsif p_tipo in ('entrega', 'envio_lavanderia', 'retorno') and v_rol not in ('housekeeping', 'admin') then
    raise exception 'Solo housekeeping o admin pueden registrar entregas, envíos a lavandería y retornos.'
      using errcode = 'insufficient_privilege';
  elsif p_tipo in ('baja', 'perdida') and v_rol = 'compras' and p_origen is distinct from 'bodega' then
    raise exception 'Compras solo puede registrar bajas y pérdidas desde bodega.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Origen y destino según el tipo (§2.2)
  case p_tipo
    when 'entrega'          then v_origen := 'bodega';     v_destino := 'en_uso';
    when 'envio_lavanderia' then v_origen := 'en_uso';     v_destino := 'lavanderia';
    when 'retorno'          then v_origen := 'lavanderia'; v_destino := 'bodega';
    when 'baja', 'perdida'  then
      if p_origen is null then
        raise exception 'Indica de qué ubicación sale la toalla.';
      end if;
      v_origen := p_origen;
      v_destino := null;
  end case;

  if p_tipo not in ('baja', 'perdida') and p_origen is not null then
    raise exception 'El origen solo se indica en bajas y pérdidas.';
  end if;

  -- Causa (obligatoria en baja y pérdida; prohibida en el resto) y habitación
  if p_tipo in ('baja', 'perdida') then
    if p_causa_id is null then
      raise exception 'La causa es obligatoria en bajas y pérdidas.';
    end if;
    select * into v_causa from public.causas c where c.id = p_causa_id;
    if not found or not v_causa.activo or v_causa.aplica_a <> p_tipo then
      raise exception 'La causa elegida no es válida para este tipo de movimiento.';
    end if;
    if v_causa.requiere_habitacion and v_habitacion is null then
      raise exception 'La causa «%» requiere el número de habitación.', v_causa.nombre;
    end if;
    if not v_causa.requiere_habitacion and v_habitacion is not null then
      raise exception 'La causa «%» no lleva habitación.', v_causa.nombre;
    end if;
    if length(v_habitacion) > 20 then
      raise exception 'La habitación admite hasta 20 caracteres.';
    end if;
  elsif p_causa_id is not null then
    raise exception 'Solo las bajas y pérdidas llevan causa.';
  elsif v_habitacion is not null then
    raise exception 'Solo las bajas y pérdidas llevan habitación.';
  end if;

  -- Fechas (§2.4 regla 4)
  perform public._validar_fecha_movimiento(v_fecha, v_rol);

  -- Forma de las líneas
  if jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'Agrega al menos una línea.';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_lineas) l
    where jsonb_typeof(l) <> 'object'
       or coalesce(l->>'tipo_toalla_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(l->>'cantidad', '') !~ '^[1-9][0-9]{0,8}$'
  ) then
    raise exception 'Cada línea necesita un tipo de toalla y una cantidad entera mayor que 0.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_lineas) l where l ? 'costo_unitario') then
    raise exception 'El costo se indica en la orden de compra.';
  end if;

  -- Se procesa ordenado por tipo para tomar los candados siempre en el mismo orden
  for v_linea in
    select (l->>'tipo_toalla_id')::uuid as tipo_toalla_id,
           (l->>'cantidad')::int        as cantidad
    from jsonb_array_elements(p_lineas) l
    order by 1
  loop
    if v_previo = v_linea.tipo_toalla_id then
      raise exception 'Hay un tipo de toalla repetido en el lote.';
    end if;
    v_previo := v_linea.tipo_toalla_id;

    select t.nombre, t.activo into v_nombre, v_activo
    from public.tipos_toalla t where t.id = v_linea.tipo_toalla_id;
    if not found then
      raise exception 'Tipo de toalla inexistente.';
    end if;
    if not v_activo then
      raise exception 'El tipo «%» está desactivado.', v_nombre;
    end if;

    -- Un movimiento a la vez por tipo de toalla (§2.4 regla 3)
    perform pg_advisory_xact_lock(hashtextextended('toallas:' || v_linea.tipo_toalla_id::text, 0));

    -- Bajas y pérdidas guardan foto del costo promedio
    v_costo := case when p_tipo in ('baja', 'perdida')
                    then public._costo_promedio(v_linea.tipo_toalla_id, v_fecha) end;

    -- Sin saldo negativo
    select coalesce(sum(
             case when m.destino = v_origen then m.cantidad else 0 end
           - case when m.origen  = v_origen then m.cantidad else 0 end), 0)
      into v_saldo
    from public.movimientos m
    where m.tipo_toalla_id = v_linea.tipo_toalla_id
      and (m.origen = v_origen or m.destino = v_origen);

    if v_saldo < v_linea.cantidad then
      raise exception
        'No hay suficientes «%» en %: hay %, se piden %. Registra primero lo que falta (recepción, entrega o retorno) o haz un conteo físico.',
        v_nombre, case v_origen when 'en_uso' then 'habitación' when 'lavanderia' then 'lavandería' else 'bodega' end, v_saldo, v_linea.cantidad;
    end if;

    v_min := public._saldo_minimo(v_linea.tipo_toalla_id, v_origen, v_fecha, -v_linea.cantidad);
    if v_min < 0 then
      raise exception
        'Con esa fecha, «%» quedaría con saldo negativo en % en algún momento posterior. Usa una fecha más reciente o registra primero lo que falta.',
        v_nombre, case v_origen when 'en_uso' then 'habitación' when 'lavanderia' then 'lavandería' else 'bodega' end;
    end if;

    insert into public.movimientos (
      lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, causa_id, habitacion,
      costo_unitario, nota, fecha_movimiento, creado_por
    ) values (
      v_lote, p_tipo, v_linea.tipo_toalla_id, v_linea.cantidad, v_origen, v_destino, p_causa_id, v_habitacion,
      v_costo, nullif(btrim(p_nota), ''), v_fecha, v_uid
    );
  end loop;

  return v_lote;
end;
$$;

revoke all on function public.registrar_lote(
  public.tipo_movimiento, jsonb, timestamptz, uuid, public.ubicacion, text, text
) from public, anon, authenticated;
grant execute on function public.registrar_lote(
  public.tipo_movimiento, jsonb, timestamptz, uuid, public.ubicacion, text, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- revertir_movimiento: la reversión copia la habitación. Misma firma: conserva permisos.
-- ---------------------------------------------------------------------------
create or replace function public.revertir_movimiento(p_id uuid, p_motivo text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mov     public.movimientos;
  v_nuevo   uuid;
  v_min     int;
  v_nombre  text;
begin
  if public.rol_actual() is distinct from 'admin' then
    raise exception 'Solo el admin puede revertir movimientos.' using errcode = 'insufficient_privilege';
  end if;
  if p_motivo is null or length(btrim(p_motivo)) = 0 then
    raise exception 'El motivo de la reversión es obligatorio.';
  end if;

  select * into v_mov from public.movimientos m where m.id = p_id;
  if not found then
    raise exception 'El movimiento no existe.';
  end if;
  if v_mov.revierte_id is not null then
    raise exception 'Ese movimiento ya es una reversión.';
  end if;
  if v_mov.tipo = 'ajuste' then
    raise exception 'Los ajustes no se revierten: corrígelos con un nuevo conteo.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('toallas:' || v_mov.tipo_toalla_id::text, 0));

  if exists (select 1 from public.movimientos r where r.revierte_id = p_id) then
    raise exception 'Ese movimiento ya fue revertido.';
  end if;

  -- La reversión saca la cantidad del destino original: no puede dejarlo en negativo
  if v_mov.destino is not null then
    v_min := public._saldo_minimo(v_mov.tipo_toalla_id, v_mov.destino, now(), -v_mov.cantidad);
    if v_min < 0 then
      select t.nombre into v_nombre from public.tipos_toalla t where t.id = v_mov.tipo_toalla_id;
      raise exception
        'No se puede revertir: «%» quedaría con saldo negativo en %. Revierte primero los movimientos posteriores.',
        v_nombre, case v_mov.destino when 'en_uso' then 'habitación' when 'lavanderia' then 'lavandería' else 'bodega' end;
    end if;
  end if;

  insert into public.movimientos (
    lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, causa_id, habitacion,
    costo_unitario, proveedor, documento_ref, nota, fecha_movimiento, revierte_id, recepcion_id, creado_por
  ) values (
    gen_random_uuid(), v_mov.tipo, v_mov.tipo_toalla_id, v_mov.cantidad,
    v_mov.destino, v_mov.origen, v_mov.causa_id, v_mov.habitacion,
    v_mov.costo_unitario, v_mov.proveedor, v_mov.documento_ref,
    'Reversión: ' || btrim(p_motivo), now(), v_mov.id, v_mov.recepcion_id, (select auth.uid())
  )
  returning id into v_nuevo;

  return v_nuevo;
end;
$$;

-- ---------------------------------------------------------------------------
-- guardar_causa: recibe p_requiere_habitacion. null = no cambiarlo (al crear, false).
-- ---------------------------------------------------------------------------
drop function public.guardar_causa(text, uuid, public.tipo_movimiento, boolean);

create function public.guardar_causa(
  p_nombre              text,
  p_id                  uuid default null,
  p_aplica_a            public.tipo_movimiento default null,
  p_activo              boolean default true,
  p_requiere_habitacion boolean default null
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
    insert into public.causas (nombre, aplica_a, activo, requiere_habitacion)
    values (v_nombre, v_aplica, p_activo, coalesce(p_requiere_habitacion, false))
    returning id into v_id;
  else
    update public.causas c
       set nombre = v_nombre,
           activo = p_activo,
           requiere_habitacion = coalesce(p_requiere_habitacion, c.requiere_habitacion)
     where c.id = p_id;
    v_id := p_id;
  end if;

  return v_id;
end;
$$;

revoke all on function public.guardar_causa(text, uuid, public.tipo_movimiento, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.guardar_causa(text, uuid, public.tipo_movimiento, boolean, boolean)
  to authenticated;
