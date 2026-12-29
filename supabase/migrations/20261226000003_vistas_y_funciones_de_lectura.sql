-- Vistas y funciones de lectura (§2.3). El saldo NUNCA se guarda: siempre se calcula
-- desde movimientos.

-- ---------------------------------------------------------------------------
-- v_saldos: saldo actual por tipo de toalla x ubicación.
-- security_invoker = true: se evalúan RLS y privilegios del usuario que consulta
-- (solo usa columnas de movimientos que no incluyen costos).
-- ---------------------------------------------------------------------------
create view public.v_saldos
with (security_invoker = true) as
select
  t.id as tipo_toalla_id,
  u.ubicacion,
  coalesce(sum(
      case when m.destino = u.ubicacion then m.cantidad else 0 end
    - case when m.origen  = u.ubicacion then m.cantidad else 0 end
  ), 0)::int as cantidad
from public.tipos_toalla t
cross join unnest(enum_range(null::public.ubicacion)) as u(ubicacion)
left join public.movimientos m
  on m.tipo_toalla_id = t.id
 and (m.origen = u.ubicacion or m.destino = u.ubicacion)
group by t.id, u.ubicacion;

-- ---------------------------------------------------------------------------
-- saldo_al(fecha): lo mismo, solo con movimientos hasta esa fecha.
-- Se usa en conteos y reportes.
-- ---------------------------------------------------------------------------
create function public.saldo_al(p_fecha timestamptz)
returns table (tipo_toalla_id uuid, ubicacion public.ubicacion, cantidad int)
language sql
stable
set search_path = ''
as $$
  select
    t.id,
    u.ubicacion,
    coalesce(sum(
        case when m.destino = u.ubicacion then m.cantidad else 0 end
      - case when m.origen  = u.ubicacion then m.cantidad else 0 end
    ), 0)::int
  from public.tipos_toalla t
  cross join unnest(enum_range(null::public.ubicacion)) as u(ubicacion)
  left join public.movimientos m
    on m.tipo_toalla_id = t.id
   and m.fecha_movimiento <= p_fecha
   and (m.origen = u.ubicacion or m.destino = u.ubicacion)
  group by t.id, u.ubicacion
$$;

-- ---------------------------------------------------------------------------
-- Costo promedio ponderado de un tipo hasta una fecha: compras y ajustes positivos
-- con costo. Se excluyen las reversiones y los movimientos ya revertidos (un error
-- corregido no debe contar).
-- _costo_promedio es interna (la usan funciones SECURITY DEFINER);
-- costo_promedio es la versión pública, solo para compras y admin.
-- ---------------------------------------------------------------------------
create function public._costo_promedio(p_tipo_toalla_id uuid, p_fecha timestamptz)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select round(sum(m.cantidad * m.costo_unitario) / nullif(sum(m.cantidad), 0), 2)
  from public.movimientos m
  where m.tipo_toalla_id = p_tipo_toalla_id
    and m.fecha_movimiento <= p_fecha
    and m.revierte_id is null
    and m.costo_unitario is not null
    and (m.tipo = 'compra' or (m.tipo = 'ajuste' and m.origen is null))
    and not exists (select 1 from public.movimientos r where r.revierte_id = m.id)
$$;

create function public.costo_promedio(p_tipo_toalla_id uuid, p_fecha timestamptz default now())
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.rol_actual() in ('compras', 'admin')
      then public._costo_promedio(p_tipo_toalla_id, p_fecha)
  end
$$;

-- ---------------------------------------------------------------------------
-- v_movimientos: lectura de movimientos para la app.
-- Corre con los privilegios del dueño (para poder leer costo_unitario) pero:
--   * solo devuelve filas a usuarios activos, y
--   * oculta los costos a quien no sea compras o admin (§3: housekeeping no ve montos).
-- security_barrier evita que filtros de la consulta externa se evalúen antes del control.
-- ---------------------------------------------------------------------------
create view public.v_movimientos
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
  m.creado_por
from public.movimientos m
where public.rol_actual() is not null;

-- ---------------------------------------------------------------------------
-- _saldo_minimo: el saldo más bajo que alcanzaría una ubicación en cualquier momento
-- si se insertara un evento (fecha, delta). Con movimientos con fecha pasada, no basta
-- con mirar el saldo de hoy: insertar un movimiento en el pasado reduce el saldo en
-- todos los instantes posteriores, y ninguno puede quedar bajo 0 (§2.4 regla 3).
-- Interna: solo la llaman funciones SECURITY DEFINER.
-- ---------------------------------------------------------------------------
create function public._saldo_minimo(
  p_tipo_toalla_id uuid,
  p_ubicacion public.ubicacion,
  p_fecha timestamptz,
  p_delta int
)
returns int
language sql
stable
set search_path = ''
as $$
  with eventos as (
    select
      m.fecha_movimiento as f,
      (  case when m.destino = p_ubicacion then m.cantidad else 0 end
       - case when m.origen  = p_ubicacion then m.cantidad else 0 end) as d
    from public.movimientos m
    where m.tipo_toalla_id = p_tipo_toalla_id
      and (m.origen = p_ubicacion or m.destino = p_ubicacion)
    union all
    select p_fecha, p_delta
  ),
  corrido as (
    select sum(d) over (order by f) as saldo from eventos
  )
  select min(saldo)::int from corrido
$$;
