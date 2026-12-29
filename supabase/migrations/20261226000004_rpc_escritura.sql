-- Funciones RPC de escritura (§2.4 regla 2). Los movimientos solo se crean aquí:
-- las tablas no tienen privilegios de INSERT/UPDATE/DELETE para los roles de la API.
-- Todas son SECURITY DEFINER con search_path vacío y validan el rol con rol_actual().

-- ---------------------------------------------------------------------------
-- registrar_lote: crea las líneas de un mismo registro.
--   p_lineas: [{ "tipo_toalla_id": uuid, "cantidad": int, "costo_unitario": numeric? }, ...]
--   p_fecha:  null = ahora. No puede ser futura, anterior al último conteo aprobado,
--             ni más de 5 días atrás (salvo admin), contando días en America/Panama.
--   p_origen: solo para baja/perdida (de qué ubicación sale). En los demás tipos el
--             origen y el destino los fija el tipo.
-- Devuelve el lote_id.
-- No cubre 'ajuste': los ajustes nacen solo al aprobar un conteo.
-- ---------------------------------------------------------------------------
create function public.registrar_lote(
  p_tipo           public.tipo_movimiento,
  p_lineas         jsonb,
  p_fecha          timestamptz default null,
  p_causa_id       uuid default null,
  p_origen         public.ubicacion default null,
  p_proveedor      text default null,
  p_documento_ref  text default null,
  p_nota           text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol      public.rol := public.rol_actual();
  v_uid      uuid := (select auth.uid());
  v_ahora    timestamptz := now();
  v_fecha    timestamptz := coalesce(p_fecha, now());
  v_hoy      date := (now() at time zone 'America/Panama')::date;
  v_origen   public.ubicacion;
  v_destino  public.ubicacion;
  v_lote     uuid := gen_random_uuid();
  v_corte    timestamptz;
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
  elsif p_tipo = 'compra' and v_rol not in ('compras', 'admin') then
    raise exception 'Solo compras o admin pueden registrar compras.' using errcode = 'insufficient_privilege';
  elsif p_tipo in ('entrega', 'envio_lavanderia', 'retorno') and v_rol not in ('housekeeping', 'admin') then
    raise exception 'Solo housekeeping o admin pueden registrar entregas, envíos a lavandería y retornos.'
      using errcode = 'insufficient_privilege';
  elsif p_tipo in ('baja', 'perdida') and v_rol = 'compras' and p_origen is distinct from 'bodega' then
    raise exception 'Compras solo puede registrar bajas y pérdidas desde bodega.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Origen y destino según el tipo (§2.2)
  case p_tipo
    when 'compra'           then v_origen := null;         v_destino := 'bodega';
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
  if p_tipo <> 'compra' and (p_proveedor is not null or p_documento_ref is not null) then
    raise exception 'El proveedor y el documento solo aplican a compras.';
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
  if v_fecha > v_ahora then
    raise exception 'La fecha del movimiento no puede ser futura.';
  end if;
  select max(c.fecha_corte) into v_corte from public.conteos c where c.estado = 'aprobado';
  if v_corte is not null and v_fecha < v_corte then
    raise exception 'No se puede registrar con fecha anterior al último conteo aprobado (%).',
      to_char(v_corte at time zone 'America/Panama', 'DD/MM/YYYY HH24:MI');
  end if;
  if v_rol <> 'admin' and (v_fecha at time zone 'America/Panama')::date < v_hoy - 5 then
    raise exception 'Solo se pueden registrar movimientos con hasta 5 días de atraso. Pide al admin que lo registre.';
  end if;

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
       or coalesce(l->>'costo_unitario', '0') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$'
  ) then
    raise exception 'Cada línea necesita un tipo de toalla y una cantidad entera mayor que 0.';
  end if;

  -- Se procesa ordenado por tipo para tomar los candados siempre en el mismo orden
  for v_linea in
    select (l->>'tipo_toalla_id')::uuid        as tipo_toalla_id,
           (l->>'cantidad')::int               as cantidad,
           nullif(l->>'costo_unitario', '')::numeric as costo_unitario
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

    -- Costo: la compra lo trae; bajas y pérdidas guardan foto del costo promedio
    if p_tipo = 'compra' then
      if v_linea.costo_unitario is null then
        raise exception 'Falta el costo unitario de «%».', v_nombre;
      end if;
      v_costo := v_linea.costo_unitario;
    else
      if v_linea.costo_unitario is not null then
        raise exception 'Solo las compras llevan costo unitario.';
      end if;
      v_costo := case when p_tipo in ('baja', 'perdida')
                      then public._costo_promedio(v_linea.tipo_toalla_id, v_fecha) end;
    end if;

    -- Sin saldo negativo
    if v_origen is not null then
      select coalesce(sum(
               case when m.destino = v_origen then m.cantidad else 0 end
             - case when m.origen  = v_origen then m.cantidad else 0 end), 0)
        into v_saldo
      from public.movimientos m
      where m.tipo_toalla_id = v_linea.tipo_toalla_id
        and (m.origen = v_origen or m.destino = v_origen);

      if v_saldo < v_linea.cantidad then
        raise exception
          'No hay suficientes «%» en %: hay %, se piden %. Registra primero lo que falta (compra, entrega o retorno) o haz un conteo físico.',
          v_nombre, replace(v_origen::text, '_', ' '), v_saldo, v_linea.cantidad;
      end if;

      v_min := public._saldo_minimo(v_linea.tipo_toalla_id, v_origen, v_fecha, -v_linea.cantidad);
      if v_min < 0 then
        raise exception
          'Con esa fecha, «%» quedaría con saldo negativo en % en algún momento posterior. Usa una fecha más reciente o registra primero lo que falta.',
          v_nombre, replace(v_origen::text, '_', ' ');
      end if;
    end if;

    insert into public.movimientos (
      lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, causa_id,
      costo_unitario, proveedor, documento_ref, nota, fecha_movimiento, creado_por
    ) values (
      v_lote, p_tipo, v_linea.tipo_toalla_id, v_linea.cantidad, v_origen, v_destino, p_causa_id,
      v_costo, nullif(btrim(p_proveedor), ''), nullif(btrim(p_documento_ref), ''),
      nullif(btrim(p_nota), ''), v_fecha, v_uid
    );
  end loop;

  return v_lote;
end;
$$;

-- ---------------------------------------------------------------------------
-- revertir_movimiento: solo admin. Inserta el movimiento inverso, enlazado al original.
-- No se revierte dos veces (unique en revierte_id), no se revierte una reversión y no se
-- revierten ajustes (nacen de un conteo aprobado: se corrigen con un conteo nuevo).
-- La reversión queda con fecha = ahora, de modo que nunca toca un conteo ya cerrado.
-- ---------------------------------------------------------------------------
create function public.revertir_movimiento(p_id uuid, p_motivo text)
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
    costo_unitario, proveedor, documento_ref, nota, fecha_movimiento, revierte_id, creado_por
  ) values (
    gen_random_uuid(), v_mov.tipo, v_mov.tipo_toalla_id, v_mov.cantidad,
    v_mov.destino, v_mov.origen, v_mov.causa_id,
    v_mov.costo_unitario, v_mov.proveedor, v_mov.documento_ref,
    'Reversión: ' || btrim(p_motivo), now(), v_mov.id, (select auth.uid())
  )
  returning id into v_nuevo;

  return v_nuevo;
end;
$$;

-- ---------------------------------------------------------------------------
-- actualizar_perfil: el admin cambia nombre, rol o activo. No hay política de UPDATE
-- sobre perfiles: esta es la única vía. Un admin no puede quitarse a sí mismo el acceso.
-- ---------------------------------------------------------------------------
create function public.actualizar_perfil(
  p_id      uuid,
  p_nombre  text,
  p_rol     public.rol,
  p_activo  boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.rol_actual() is distinct from 'admin' then
    raise exception 'Solo el admin puede modificar usuarios.' using errcode = 'insufficient_privilege';
  end if;
  if p_id = (select auth.uid()) and (p_activo is not true or p_rol <> 'admin') then
    raise exception 'No puedes desactivarte ni quitarte tu propio rol de admin.';
  end if;

  update public.perfiles p
     set nombre = coalesce(nullif(btrim(p_nombre), ''), p.nombre),
         rol    = p_rol,
         activo = p_activo
   where p.id = p_id;

  if not found then
    raise exception 'El usuario no existe.';
  end if;
end;
$$;
