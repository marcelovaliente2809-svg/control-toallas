-- Escritura de órdenes de compra y recepción (PLAN.md §2.4 y §3).
-- Las tablas no tienen INSERT/UPDATE/DELETE para la API: estas funciones son la única vía.

-- ---------------------------------------------------------------------------
-- Reglas de fecha de §2.4 regla 4, compartidas por registrar_lote y registrar_recepcion.
-- Interna.
-- ---------------------------------------------------------------------------
create function public._validar_fecha_movimiento(p_fecha timestamptz, p_rol public.rol)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy   date := (now() at time zone 'America/Panama')::date;
  v_corte timestamptz;
begin
  if p_fecha > now() then
    raise exception 'La fecha del movimiento no puede ser futura.';
  end if;
  select max(c.fecha_corte) into v_corte from public.conteos c where c.estado = 'aprobado';
  if v_corte is not null and p_fecha < v_corte then
    raise exception 'No se puede registrar con fecha anterior al último conteo aprobado (%).',
      to_char(v_corte at time zone 'America/Panama', 'DD/MM/YYYY HH24:MI');
  end if;
  if p_rol <> 'admin' and (p_fecha at time zone 'America/Panama')::date < v_hoy - 5 then
    raise exception 'Solo se pueden registrar movimientos con hasta 5 días de atraso. Pide al admin que lo registre.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- crear_orden_compra
--   p_lineas: [{ "tipo_toalla_id": uuid, "cantidad": int, "costo_unitario": numeric }, ...]
--   No crea ningún movimiento: la orden no suma al saldo.
-- ---------------------------------------------------------------------------
create function public.crear_orden_compra(
  p_lineas        jsonb,
  p_fecha_pedido  date default null,
  p_proveedor     text default null,
  p_documento_ref text default null,
  p_nota          text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol    public.rol := public.rol_actual();
  v_hoy    date := (now() at time zone 'America/Panama')::date;
  v_fecha  date := coalesce(p_fecha_pedido, (now() at time zone 'America/Panama')::date);
  v_orden  uuid;
  v_linea  record;
  v_nombre text;
  v_activo boolean;
begin
  if v_rol is null or v_rol not in ('compras', 'admin') then
    raise exception 'Solo compras o admin pueden crear órdenes de compra.' using errcode = 'insufficient_privilege';
  end if;
  if v_fecha > v_hoy then
    raise exception 'La fecha del pedido no puede ser futura.';
  end if;
  if jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'Agrega al menos una línea.';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_lineas) l
    where jsonb_typeof(l) <> 'object'
       or coalesce(l->>'tipo_toalla_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(l->>'cantidad', '') !~ '^[1-9][0-9]{0,8}$'
       or coalesce(l->>'costo_unitario', '') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$'
  ) then
    raise exception 'Cada línea necesita un tipo de toalla, una cantidad entera mayor que 0 y un costo unitario.';
  end if;
  if (select count(*) <> count(distinct (l->>'tipo_toalla_id')::uuid) from jsonb_array_elements(p_lineas) l) then
    raise exception 'Hay un tipo de toalla repetido en la orden.';
  end if;

  insert into public.ordenes_compra (fecha_pedido, proveedor, documento_ref, nota, creado_por)
  values (v_fecha, nullif(btrim(p_proveedor), ''), nullif(btrim(p_documento_ref), ''),
          nullif(btrim(p_nota), ''), (select auth.uid()))
  returning id into v_orden;

  for v_linea in
    select (l->>'tipo_toalla_id')::uuid     as tipo_toalla_id,
           (l->>'cantidad')::int            as cantidad,
           (l->>'costo_unitario')::numeric  as costo_unitario
    from jsonb_array_elements(p_lineas) l
  loop
    select t.nombre, t.activo into v_nombre, v_activo
    from public.tipos_toalla t where t.id = v_linea.tipo_toalla_id;
    if not found then
      raise exception 'Tipo de toalla inexistente.';
    end if;
    if not v_activo then
      raise exception 'El tipo «%» está desactivado.', v_nombre;
    end if;

    insert into public.orden_compra_lineas (orden_id, tipo_toalla_id, cantidad, costo_unitario)
    values (v_orden, v_linea.tipo_toalla_id, v_linea.cantidad, v_linea.costo_unitario);
  end loop;

  return v_orden;
end;
$$;

-- ---------------------------------------------------------------------------
-- registrar_recepcion: lo que llegó y se acepta. Entra a bodega en este momento,
-- con el costo y el proveedor de la orden.
--   p_lineas: [{ "tipo_toalla_id": uuid, "cantidad": int }, ...]
-- Acepta un tipo desactivado después de pedirlo. Nunca más de lo pendiente.
-- ---------------------------------------------------------------------------
create function public.registrar_recepcion(
  p_orden_id      uuid,
  p_lineas        jsonb,
  p_fecha         timestamptz default null,
  p_documento_ref text default null,
  p_nota          text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol       public.rol := public.rol_actual();
  v_uid       uuid := (select auth.uid());
  v_fecha     timestamptz := coalesce(p_fecha, now());
  v_orden     public.ordenes_compra;
  v_recepcion uuid;
  v_lote      uuid := gen_random_uuid();
  v_linea     record;
  v_pedido    record;
  v_nombre    text;
begin
  if v_rol is null or v_rol not in ('housekeeping', 'admin') then
    raise exception 'Solo housekeeping o admin pueden registrar lo recibido.' using errcode = 'insufficient_privilege';
  end if;

  -- Serializa recepciones y cierres de la misma orden
  select * into v_orden from public.ordenes_compra o where o.id = p_orden_id for update;
  if not found then
    raise exception 'La orden no existe.';
  end if;

  perform public._validar_fecha_movimiento(v_fecha, v_rol);
  if (v_fecha at time zone 'America/Panama')::date < v_orden.fecha_pedido then
    raise exception 'La recepción no puede ser anterior a la fecha del pedido (%).',
      to_char(v_orden.fecha_pedido, 'DD/MM/YYYY');
  end if;

  if jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'Indica la cantidad recibida de al menos un tipo de toalla.';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_lineas) l
    where jsonb_typeof(l) <> 'object'
       or coalesce(l->>'tipo_toalla_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(l->>'cantidad', '') !~ '^[1-9][0-9]{0,8}$'
       or l ? 'costo_unitario'
  ) then
    raise exception 'Cada línea necesita un tipo de toalla y una cantidad entera mayor que 0.';
  end if;
  if (select count(*) <> count(distinct (l->>'tipo_toalla_id')::uuid) from jsonb_array_elements(p_lineas) l) then
    raise exception 'Hay un tipo de toalla repetido en la recepción.';
  end if;

  insert into public.recepciones (orden_id, fecha_recepcion, documento_ref, nota, creado_por)
  values (v_orden.id, v_fecha, nullif(btrim(p_documento_ref), ''), nullif(btrim(p_nota), ''), v_uid)
  returning id into v_recepcion;

  -- Ordenado por tipo para tomar los candados siempre en el mismo orden
  for v_linea in
    select (l->>'tipo_toalla_id')::uuid as tipo_toalla_id,
           (l->>'cantidad')::int        as cantidad
    from jsonb_array_elements(p_lineas) l
    order by 1
  loop
    perform pg_advisory_xact_lock(hashtextextended('toallas:' || v_linea.tipo_toalla_id::text, 0));

    select c.pendiente, c.costo_unitario into v_pedido
    from public._orden_lineas_calculo c
    where c.orden_id = v_orden.id and c.tipo_toalla_id = v_linea.tipo_toalla_id;
    if not found then
      raise exception 'Ese tipo de toalla no está en la orden.';
    end if;
    if v_linea.cantidad > v_pedido.pendiente then
      select t.nombre into v_nombre from public.tipos_toalla t where t.id = v_linea.tipo_toalla_id;
      raise exception
        'De «%» quedan % pendientes y se quieren recibir %. Registra solo lo pendiente y anota el sobrante en la nota.',
        v_nombre, v_pedido.pendiente, v_linea.cantidad;
    end if;

    insert into public.movimientos (
      lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, costo_unitario,
      proveedor, documento_ref, nota, fecha_movimiento, recepcion_id, creado_por
    ) values (
      v_lote, 'compra', v_linea.tipo_toalla_id, v_linea.cantidad, null, 'bodega', v_pedido.costo_unitario,
      v_orden.proveedor, coalesce(nullif(btrim(p_documento_ref), ''), v_orden.documento_ref),
      nullif(btrim(p_nota), ''), v_fecha, v_recepcion, v_uid
    );
  end loop;

  return v_recepcion;
end;
$$;

-- ---------------------------------------------------------------------------
-- revisar_recepcion: conforme o con novedad. No toca el saldo. Cada revisión es un
-- registro nuevo; vale la última.
--   p_costos (opcional): [{ "tipo_toalla_id": uuid, "costo_unitario": numeric }, ...]
--   Costo facturado cuando difiere del vigente. Exige p_motivo_costo.
-- ---------------------------------------------------------------------------
create function public.revisar_recepcion(
  p_recepcion_id uuid,
  p_resultado    public.resultado_revision,
  p_nota         text default null,
  p_costos       jsonb default null,
  p_motivo_costo text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol      public.rol := public.rol_actual();
  v_uid      uuid := (select auth.uid());
  v_motivo   text := nullif(btrim(p_motivo_costo), '');
  v_costos   boolean := false;
  v_revision uuid;
  v_linea    record;
  v_vigente  numeric;
  v_nombre   text;
begin
  if v_rol is null or v_rol not in ('compras', 'admin') then
    raise exception 'Solo compras o admin pueden revisar recepciones.' using errcode = 'insufficient_privilege';
  end if;

  perform 1 from public.recepciones r where r.id = p_recepcion_id for update;
  if not found then
    raise exception 'La recepción no existe.';
  end if;
  if not exists (
    select 1 from public.movimientos m
    where m.recepcion_id = p_recepcion_id
      and m.revierte_id is null
      and not exists (select 1 from public.movimientos x where x.revierte_id = m.id)
  ) then
    raise exception 'Esa recepción fue revertida: no hay nada que revisar.';
  end if;

  if p_resultado is null then
    raise exception 'Indica si la recepción está conforme o con novedad.';
  end if;
  if p_resultado = 'con_novedad' and nullif(btrim(p_nota), '') is null then
    raise exception 'Describe la novedad en la nota.';
  end if;

  if p_costos is not null then
    if jsonb_typeof(p_costos) is distinct from 'array' then
      raise exception 'Los costos facturados no tienen un formato válido.';
    end if;
    v_costos := jsonb_array_length(p_costos) > 0;
  end if;

  if v_costos then
    if v_motivo is null then
      raise exception 'El motivo del cambio de costo es obligatorio.';
    end if;
    if exists (
      select 1
      from jsonb_array_elements(p_costos) l
      where jsonb_typeof(l) <> 'object'
         or coalesce(l->>'tipo_toalla_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or coalesce(l->>'costo_unitario', '') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$'
    ) then
      raise exception 'Cada costo facturado necesita un tipo de toalla y un costo unitario.';
    end if;
    if (select count(*) <> count(distinct (l->>'tipo_toalla_id')::uuid) from jsonb_array_elements(p_costos) l) then
      raise exception 'Hay un tipo de toalla repetido en los costos.';
    end if;
  elsif v_motivo is not null then
    raise exception 'Escribiste un motivo de costo pero ningún costo facturado.';
  end if;

  insert into public.recepcion_revisiones (recepcion_id, resultado, nota, creado_por)
  values (p_recepcion_id, p_resultado, nullif(btrim(p_nota), ''), v_uid)
  returning id into v_revision;

  if v_costos then
    for v_linea in
      select (l->>'tipo_toalla_id')::uuid     as tipo_toalla_id,
             (l->>'costo_unitario')::numeric  as costo_unitario
      from jsonb_array_elements(p_costos) l
    loop
      select coalesce(k.costo_unitario, m.costo_unitario), t.nombre into v_vigente, v_nombre
      from public.movimientos m
      join public.tipos_toalla t on t.id = m.tipo_toalla_id
      left join public._costos_corregidos k
        on k.recepcion_id = m.recepcion_id and k.tipo_toalla_id = m.tipo_toalla_id
      where m.recepcion_id = p_recepcion_id
        and m.tipo_toalla_id = v_linea.tipo_toalla_id
        and m.revierte_id is null
        and not exists (select 1 from public.movimientos x where x.revierte_id = m.id);
      if not found then
        raise exception 'Solo se puede corregir el costo de lo recibido (y no revertido) en esta recepción.';
      end if;
      if v_vigente = v_linea.costo_unitario then
        raise exception 'El costo de «%» ya es ese: deja el campo vacío.', v_nombre;
      end if;

      insert into public.revision_costos (revision_id, tipo_toalla_id, costo_unitario, motivo, creado_por)
      values (v_revision, v_linea.tipo_toalla_id, v_linea.costo_unitario, v_motivo, v_uid);
    end loop;
  end if;

  return v_revision;
end;
$$;

-- ---------------------------------------------------------------------------
-- cerrar_pendiente: lo que ya no se va a recibir. Sin p_tipo_toalla_id cierra todo
-- lo pendiente de la orden. Devuelve la cantidad cerrada.
-- ---------------------------------------------------------------------------
create function public.cerrar_pendiente(
  p_orden_id       uuid,
  p_motivo         text,
  p_tipo_toalla_id uuid default null
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol    public.rol := public.rol_actual();
  v_motivo text := nullif(btrim(p_motivo), '');
  v_total  int;
begin
  if v_rol is null or v_rol not in ('compras', 'admin') then
    raise exception 'Solo compras o admin pueden cerrar o cancelar lo pendiente.' using errcode = 'insufficient_privilege';
  end if;
  if v_motivo is null then
    raise exception 'El motivo es obligatorio.';
  end if;

  perform 1 from public.ordenes_compra o where o.id = p_orden_id for update;
  if not found then
    raise exception 'La orden no existe.';
  end if;

  with cierre as (
    insert into public.orden_cierres (orden_id, tipo_toalla_id, cantidad, motivo, creado_por)
    select c.orden_id, c.tipo_toalla_id, c.pendiente, v_motivo, (select auth.uid())
    from public._orden_lineas_calculo c
    where c.orden_id = p_orden_id
      and c.pendiente > 0
      and (p_tipo_toalla_id is null or c.tipo_toalla_id = p_tipo_toalla_id)
    returning cantidad
  )
  select coalesce(sum(cantidad), 0)::int into v_total from cierre;

  if v_total = 0 then
    raise exception 'No queda nada pendiente por cerrar.';
  end if;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------------
-- registrar_lote: ya no registra compras (ni recibe proveedor, documento o costo).
-- Cambian los parámetros, así que se reemplaza la función.
-- ---------------------------------------------------------------------------
drop function public.registrar_lote(
  public.tipo_movimiento, jsonb, timestamptz, uuid, public.ubicacion, text, text, text
);

create function public.registrar_lote(
  p_tipo     public.tipo_movimiento,
  p_lineas   jsonb,
  p_fecha    timestamptz default null,
  p_causa_id uuid default null,
  p_origen   public.ubicacion default null,
  p_nota     text default null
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

  -- Causa (obligatoria en baja y pérdida; prohibida en el resto)
  if p_tipo in ('baja', 'perdida') then
    if p_causa_id is null then
      raise exception 'La causa es obligatoria en bajas y pérdidas.';
    end if;
    select * into v_causa from public.causas c where c.id = p_causa_id;
    if not found or not v_causa.activo or v_causa.aplica_a <> p_tipo then
      raise exception 'La causa elegida no es válida para este tipo de movimiento.';
    end if;
  elsif p_causa_id is not null then
    raise exception 'Solo las bajas y pérdidas llevan causa.';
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
        v_nombre, replace(v_origen::text, '_', ' '), v_saldo, v_linea.cantidad;
    end if;

    v_min := public._saldo_minimo(v_linea.tipo_toalla_id, v_origen, v_fecha, -v_linea.cantidad);
    if v_min < 0 then
      raise exception
        'Con esa fecha, «%» quedaría con saldo negativo en % en algún momento posterior. Usa una fecha más reciente o registra primero lo que falta.',
        v_nombre, replace(v_origen::text, '_', ' ');
    end if;

    insert into public.movimientos (
      lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, causa_id,
      costo_unitario, nota, fecha_movimiento, creado_por
    ) values (
      v_lote, p_tipo, v_linea.tipo_toalla_id, v_linea.cantidad, v_origen, v_destino, p_causa_id,
      v_costo, nullif(btrim(p_nota), ''), v_fecha, v_uid
    );
  end loop;

  return v_lote;
end;
$$;

-- ---------------------------------------------------------------------------
-- revertir_movimiento: igual que antes, y la reversión conserva recepcion_id para
-- que la cantidad vuelva a quedar pendiente en la orden.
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
        v_nombre, replace(v_mov.destino::text, '_', ' ');
    end if;
  end if;

  insert into public.movimientos (
    lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, causa_id,
    costo_unitario, proveedor, documento_ref, nota, fecha_movimiento, revierte_id, recepcion_id, creado_por
  ) values (
    gen_random_uuid(), v_mov.tipo, v_mov.tipo_toalla_id, v_mov.cantidad,
    v_mov.destino, v_mov.origen, v_mov.causa_id,
    v_mov.costo_unitario, v_mov.proveedor, v_mov.documento_ref,
    'Reversión: ' || btrim(p_motivo), now(), v_mov.id, v_mov.recepcion_id, (select auth.uid())
  )
  returning id into v_nuevo;

  return v_nuevo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privilegios. El EXECUTE para PUBLIC es un valor por defecto global: hay que
-- quitarlo en cada función nueva.
-- ---------------------------------------------------------------------------
revoke all on function public._validar_fecha_movimiento(timestamptz, public.rol) from public, anon, authenticated;
revoke all on function public.crear_orden_compra(jsonb, date, text, text, text) from public, anon, authenticated;
revoke all on function public.registrar_recepcion(uuid, jsonb, timestamptz, text, text) from public, anon, authenticated;
revoke all on function public.revisar_recepcion(uuid, public.resultado_revision, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.cerrar_pendiente(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.registrar_lote(
  public.tipo_movimiento, jsonb, timestamptz, uuid, public.ubicacion, text
) from public, anon, authenticated;

grant execute on function public.crear_orden_compra(jsonb, date, text, text, text) to authenticated;
grant execute on function public.registrar_recepcion(uuid, jsonb, timestamptz, text, text) to authenticated;
grant execute on function public.revisar_recepcion(uuid, public.resultado_revision, text, jsonb, text) to authenticated;
grant execute on function public.cerrar_pendiente(uuid, text, uuid) to authenticated;
grant execute on function public.registrar_lote(
  public.tipo_movimiento, jsonb, timestamptz, uuid, public.ubicacion, text
) to authenticated;
