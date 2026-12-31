-- Órdenes de compra y recepción (PLAN.md §2.2, §2.3 y §5.5).
-- Pedir no mueve inventario: a bodega solo entra lo que se registra como recibido.
-- El estado de la orden, lo recibido y lo pendiente NO se guardan: se calculan.
-- Las funciones de escritura van en la migración siguiente.

create type public.resultado_revision as enum ('conforme', 'con_novedad');

-- ---------------------------------------------------------------------------
-- Tablas (todas de solo inserción)
-- ---------------------------------------------------------------------------
create table public.ordenes_compra (
  id            uuid primary key default gen_random_uuid(),
  creado_en     timestamptz not null default now(),
  -- correlativo visible (OC-0012); puede dejar huecos si una creación falla
  numero        int generated always as identity unique,
  fecha_pedido  date not null,
  proveedor     text,
  documento_ref text,
  nota          text,
  creado_por    uuid not null references public.perfiles (id)
);

create table public.orden_compra_lineas (
  id             uuid primary key default gen_random_uuid(),
  creado_en      timestamptz not null default now(),
  orden_id       uuid not null references public.ordenes_compra (id),
  tipo_toalla_id uuid not null references public.tipos_toalla (id),
  cantidad       int not null check (cantidad > 0),
  costo_unitario numeric(12, 2) not null check (costo_unitario >= 0),
  unique (orden_id, tipo_toalla_id)
);

create table public.recepciones (
  id              uuid primary key default gen_random_uuid(),
  creado_en       timestamptz not null default now(),
  orden_id        uuid not null references public.ordenes_compra (id),
  fecha_recepcion timestamptz not null,
  documento_ref   text,
  nota            text,
  creado_por      uuid not null references public.perfiles (id)
);
create index recepciones_orden_idx on public.recepciones (orden_id);

create table public.recepcion_revisiones (
  id           uuid primary key default gen_random_uuid(),
  creado_en    timestamptz not null default now(),
  -- "la última" se decide por secuencia: dos filas de una transacción tienen la misma hora
  secuencia    bigint generated always as identity unique,
  recepcion_id uuid not null references public.recepciones (id),
  resultado    public.resultado_revision not null,
  nota         text,
  creado_por   uuid not null references public.perfiles (id),
  constraint revision_novedad_con_nota check (
    resultado = 'conforme' or length(btrim(coalesce(nota, ''))) > 0
  )
);
create index recepcion_revisiones_recepcion_idx on public.recepcion_revisiones (recepcion_id, secuencia desc);

-- Costo facturado cuando difiere del de la orden. Solo nace dentro de una revisión.
create table public.revision_costos (
  id             uuid primary key default gen_random_uuid(),
  creado_en      timestamptz not null default now(),
  secuencia      bigint generated always as identity unique,
  revision_id    uuid not null references public.recepcion_revisiones (id),
  tipo_toalla_id uuid not null references public.tipos_toalla (id),
  costo_unitario numeric(12, 2) not null check (costo_unitario >= 0),
  motivo         text not null check (length(btrim(motivo)) > 0),
  creado_por     uuid not null references public.perfiles (id),
  unique (revision_id, tipo_toalla_id)
);

-- Lo que ya no se va a recibir
create table public.orden_cierres (
  id             uuid primary key default gen_random_uuid(),
  creado_en      timestamptz not null default now(),
  orden_id       uuid not null,
  tipo_toalla_id uuid not null,
  cantidad       int not null check (cantidad > 0),
  motivo         text not null check (length(btrim(motivo)) > 0),
  creado_por     uuid not null references public.perfiles (id),
  foreign key (orden_id, tipo_toalla_id)
    references public.orden_compra_lineas (orden_id, tipo_toalla_id)
);
create index orden_cierres_orden_idx on public.orden_cierres (orden_id);

-- ---------------------------------------------------------------------------
-- movimientos: lo recibido
-- ---------------------------------------------------------------------------
alter table public.movimientos
  add column recepcion_id uuid references public.recepciones (id);
create index movimientos_recepcion_idx on public.movimientos (recepcion_id) where recepcion_id is not null;

alter table public.movimientos
  add constraint movimientos_recepcion_solo_compra check (recepcion_id is null or tipo = 'compra');

-- Ya nadie registra una compra directa. NOT VALID: no revisa las compras anteriores,
-- que se quedan como están; sí se exige a todo lo que se inserte desde ahora.
-- (La reversión de una compra anterior no tiene recepción: por eso revierte_id.)
alter table public.movimientos
  add constraint movimientos_compra_con_recepcion check (
    tipo <> 'compra' or revierte_id is not null or recepcion_id is not null
  ) not valid;

-- ---------------------------------------------------------------------------
-- Solo inserción (misma función que movimientos)
-- ---------------------------------------------------------------------------
do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'ordenes_compra', 'orden_compra_lineas', 'recepciones',
    'recepcion_revisiones', 'revision_costos', 'orden_cierres'
  ]
  loop
    execute format(
      'create trigger %I before update or delete on public.%I for each row execute function public.bloquear_modificacion()',
      v_tabla || '_solo_insercion', v_tabla);
    execute format(
      'create trigger %I before truncate on public.%I for each statement execute function public.bloquear_modificacion()',
      v_tabla || '_sin_truncate', v_tabla);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Vistas internas (sin privilegios para la API: solo las usan otras vistas y
-- funciones SECURITY DEFINER)
-- ---------------------------------------------------------------------------
-- Última corrección de costo por recepción y tipo
create view public._costos_corregidos as
select distinct on (r.recepcion_id, c.tipo_toalla_id)
  r.recepcion_id,
  c.tipo_toalla_id,
  c.costo_unitario,
  c.motivo
from public.revision_costos c
join public.recepcion_revisiones r on r.id = c.revision_id
order by r.recepcion_id, c.tipo_toalla_id, c.secuencia desc;

-- Pedido, recibido (neto de reversiones), cerrado y pendiente por línea
create view public._orden_lineas_calculo as
with base as (
  select
    l.orden_id,
    l.tipo_toalla_id,
    l.cantidad,
    l.costo_unitario,
    coalesce((
      select sum(case when m.revierte_id is null then m.cantidad else -m.cantidad end)
      from public.recepciones rc
      join public.movimientos m on m.recepcion_id = rc.id
      where rc.orden_id = l.orden_id and m.tipo_toalla_id = l.tipo_toalla_id
    ), 0)::int as recibida,
    coalesce((
      select sum(x.cantidad) from public.orden_cierres x
      where x.orden_id = l.orden_id and x.tipo_toalla_id = l.tipo_toalla_id
    ), 0)::int as cerrada
  from public.orden_compra_lineas l
)
select base.*, (cantidad - recibida - cerrada) as pendiente
from base;

-- ---------------------------------------------------------------------------
-- Vistas de la app. Corren con los privilegios del dueño (para leer costos), solo
-- devuelven filas a usuarios activos y ocultan los montos a housekeeping (§3).
-- ---------------------------------------------------------------------------
create view public.v_orden_lineas
with (security_barrier = true) as
select
  c.orden_id,
  c.tipo_toalla_id,
  c.cantidad,
  c.recibida,
  c.cerrada,
  c.pendiente,
  case when public.rol_actual() in ('compras', 'admin') then c.costo_unitario end as costo_unitario
from public._orden_lineas_calculo c
where public.rol_actual() is not null;

create view public.v_recepciones
with (security_barrier = true) as
select
  r.id,
  r.creado_en,
  r.orden_id,
  o.numero as orden_numero,
  o.proveedor,
  r.fecha_recepcion,
  r.documento_ref,
  r.nota,
  r.creado_por,
  -- revertida por completo: no queda ningún ingreso sin reversión
  not exists (
    select 1 from public.movimientos m
    where m.recepcion_id = r.id
      and m.revierte_id is null
      and not exists (select 1 from public.movimientos x where x.revierte_id = m.id)
  ) as revertida,
  u.resultado,
  u.nota as revision_nota,
  u.creado_por as revisado_por,
  u.creado_en as revisado_en
from public.recepciones r
join public.ordenes_compra o on o.id = r.orden_id
left join lateral (
  select v.resultado, v.nota, v.creado_por, v.creado_en
  from public.recepcion_revisiones v
  where v.recepcion_id = r.id
  order by v.secuencia desc
  limit 1
) u on true
where public.rol_actual() is not null;

create view public.v_ordenes
with (security_barrier = true) as
select
  o.id,
  o.numero,
  o.creado_en,
  o.fecha_pedido,
  o.proveedor,
  o.documento_ref,
  o.nota,
  o.creado_por,
  t.pedida,
  t.recibida,
  t.cerrada,
  t.pendiente,
  case
    when t.pendiente > 0 and t.recibida > 0 then 'parcial'
    when t.pendiente > 0 then 'en_pedido'
    when t.cerrada = 0 then 'recibida'
    when t.recibida > 0 then 'cerrada'
    else 'cancelada'
  end as estado,
  (
    select count(*)::int
    from public.recepciones r
    where r.orden_id = o.id
      and not exists (select 1 from public.recepcion_revisiones v where v.recepcion_id = r.id)
      and exists (
        select 1 from public.movimientos m
        where m.recepcion_id = r.id
          and m.revierte_id is null
          and not exists (select 1 from public.movimientos x where x.revierte_id = m.id)
      )
  ) as por_revisar,
  -- total pedido, al costo de la orden
  case when public.rol_actual() in ('compras', 'admin') then t.monto end as monto
from public.ordenes_compra o
join lateral (
  select
    sum(c.cantidad)::int as pedida,
    sum(c.recibida)::int as recibida,
    sum(c.cerrada)::int as cerrada,
    sum(c.pendiente)::int as pendiente,
    sum(c.cantidad * c.costo_unitario) as monto
  from public._orden_lineas_calculo c
  where c.orden_id = o.id
) t on true
where public.rol_actual() is not null;

-- Lo pedido que todavía no llega, por tipo. Nunca forma parte del saldo.
create view public.v_en_pedido
with (security_barrier = true) as
select c.tipo_toalla_id, sum(c.pendiente)::int as cantidad
from public._orden_lineas_calculo c
where c.pendiente > 0 and public.rol_actual() is not null
group by c.tipo_toalla_id;

-- Se agregan recepcion_id y costo_vigente. costo_unitario sigue siendo el original.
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
    as costo_vigente
from public.movimientos m
left join public._costos_corregidos k
  on k.recepcion_id = m.recepcion_id and k.tipo_toalla_id = m.tipo_toalla_id
where public.rol_actual() is not null;

-- ---------------------------------------------------------------------------
-- Costo promedio: misma definición, pero con el costo vigente de cada recepción.
-- Cuenta desde la fecha del movimiento y no mira si las toallas siguen en bodega.
-- ---------------------------------------------------------------------------
create or replace function public._costo_promedio(p_tipo_toalla_id uuid, p_fecha timestamptz)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select round(
    sum(m.cantidad * coalesce(k.costo_unitario, m.costo_unitario)) / nullif(sum(m.cantidad), 0), 2)
  from public.movimientos m
  left join public._costos_corregidos k
    on k.recepcion_id = m.recepcion_id and k.tipo_toalla_id = m.tipo_toalla_id
  where m.tipo_toalla_id = p_tipo_toalla_id
    and m.fecha_movimiento <= p_fecha
    and m.revierte_id is null
    and m.costo_unitario is not null
    and (m.tipo = 'compra' or (m.tipo = 'ajuste' and m.origen is null))
    and not exists (select 1 from public.movimientos r where r.revierte_id = m.id)
$$;

-- ---------------------------------------------------------------------------
-- Privilegios y RLS. Sin INSERT/UPDATE/DELETE: se escribe solo por RPC.
-- ---------------------------------------------------------------------------
revoke all on
  public.ordenes_compra, public.orden_compra_lineas, public.recepciones,
  public.recepcion_revisiones, public.revision_costos, public.orden_cierres,
  public._costos_corregidos, public._orden_lineas_calculo,
  public.v_orden_lineas, public.v_recepciones, public.v_ordenes, public.v_en_pedido
from public, anon, authenticated;

grant select on
  public.ordenes_compra,
  public.recepciones,
  public.recepcion_revisiones,
  public.revision_costos,
  public.orden_cierres,
  public.v_orden_lineas,
  public.v_recepciones,
  public.v_ordenes,
  public.v_en_pedido
to authenticated;

-- Las líneas de la orden, sin costo_unitario (los costos salen por v_orden_lineas)
grant select (id, creado_en, orden_id, tipo_toalla_id, cantidad)
  on public.orden_compra_lineas to authenticated;

grant select (recepcion_id) on public.movimientos to authenticated;

alter table public.ordenes_compra       enable row level security;
alter table public.orden_compra_lineas  enable row level security;
alter table public.recepciones          enable row level security;
alter table public.recepcion_revisiones enable row level security;
alter table public.revision_costos      enable row level security;
alter table public.orden_cierres        enable row level security;

create policy ordenes_compra_select on public.ordenes_compra
  for select to authenticated using ((select public.rol_actual()) is not null);
create policy orden_compra_lineas_select on public.orden_compra_lineas
  for select to authenticated using ((select public.rol_actual()) is not null);
create policy recepciones_select on public.recepciones
  for select to authenticated using ((select public.rol_actual()) is not null);
create policy recepcion_revisiones_select on public.recepcion_revisiones
  for select to authenticated using ((select public.rol_actual()) is not null);
create policy orden_cierres_select on public.orden_cierres
  for select to authenticated using ((select public.rol_actual()) is not null);
-- Correcciones de costo (y sus motivos, que pueden mencionar precios): solo compras y admin
create policy revision_costos_select on public.revision_costos
  for select to authenticated using ((select public.rol_actual()) in ('compras', 'admin'));
