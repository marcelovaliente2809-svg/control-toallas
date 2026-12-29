-- Enums y tablas del modelo de datos (PLAN.md §2.1 y §2.2).
-- Los permisos (GRANT/RLS) se definen en una migración posterior.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.rol as enum ('compras', 'housekeeping', 'admin');
create type public.ubicacion as enum ('bodega', 'en_uso', 'lavanderia');
create type public.tipo_movimiento as enum (
  'compra', 'entrega', 'envio_lavanderia', 'retorno', 'baja', 'perdida', 'ajuste'
);
create type public.estado_conteo as enum ('borrador', 'enviado', 'aprobado', 'rechazado');
create type public.naturaleza_historico as enum ('registrado', 'estimado');

-- ---------------------------------------------------------------------------
-- perfiles: uno por usuario de auth.users
-- ---------------------------------------------------------------------------
create table public.perfiles (
  id        uuid primary key references auth.users (id) on delete restrict,
  creado_en timestamptz not null default now(),
  nombre    text not null check (length(btrim(nombre)) > 0),
  rol       public.rol not null,
  -- false bloquea el acceso sin borrar la historia
  activo    boolean not null default true
);

-- ---------------------------------------------------------------------------
-- Catálogos
-- ---------------------------------------------------------------------------
create table public.tipos_toalla (
  id        uuid primary key default gen_random_uuid(),
  creado_en timestamptz not null default now(),
  nombre    text not null unique check (length(btrim(nombre)) > 0),
  orden     int not null default 0,
  activo    boolean not null default true
);

create table public.causas (
  id        uuid primary key default gen_random_uuid(),
  creado_en timestamptz not null default now(),
  nombre    text not null check (length(btrim(nombre)) > 0),
  aplica_a  public.tipo_movimiento not null check (aplica_a in ('baja', 'perdida')),
  activo    boolean not null default true,
  unique (nombre, aplica_a)
);

-- ---------------------------------------------------------------------------
-- conteos (se crean antes de movimientos porque movimientos.conteo_id los referencia)
-- ---------------------------------------------------------------------------
create table public.conteos (
  id             uuid primary key default gen_random_uuid(),
  creado_en      timestamptz not null default now(),
  -- primer día del mes
  mes            date not null check (mes = date_trunc('month', mes)::date),
  -- momento contra el que se compara el saldo del sistema
  fecha_corte    timestamptz not null,
  estado         public.estado_conteo not null default 'borrador',
  -- §5.4: el primer conteo carga el inventario inicial y se excluye del reporte de pérdidas
  es_inicial     boolean not null default false,
  creado_por     uuid not null references public.perfiles (id),
  enviado_por    uuid references public.perfiles (id),
  enviado_en     timestamptz,
  revisado_por   uuid references public.perfiles (id),
  revisado_en    timestamptz,
  nota_revision  text
);

-- único por mes entre los conteos no rechazados
create unique index conteos_mes_unico on public.conteos (mes) where estado <> 'rechazado';

create table public.conteo_lineas (
  id               uuid primary key default gen_random_uuid(),
  creado_en        timestamptz not null default now(),
  conteo_id        uuid not null references public.conteos (id),
  tipo_toalla_id   uuid not null references public.tipos_toalla (id),
  ubicacion        public.ubicacion not null,
  cantidad_contada int not null check (cantidad_contada >= 0),
  -- foto del saldo al fecha_corte; se toma al enviar
  saldo_sistema    int,
  diferencia       int generated always as (cantidad_contada - saldo_sistema) stored,
  unique (conteo_id, tipo_toalla_id, ubicacion)
);

-- ---------------------------------------------------------------------------
-- movimientos: append-only, única fuente del saldo
-- ---------------------------------------------------------------------------
create table public.movimientos (
  id               uuid primary key default gen_random_uuid(),
  creado_en        timestamptz not null default now(),
  -- agrupa las líneas de un mismo registro (ej. una entrega de 3 tipos)
  lote_id          uuid not null,
  tipo             public.tipo_movimiento not null,
  tipo_toalla_id   uuid not null references public.tipos_toalla (id),
  -- siempre positiva; el sentido lo dan origen y destino
  cantidad         int not null check (cantidad > 0),
  -- null = fuera del sistema (proveedor, basura)
  origen           public.ubicacion,
  destino          public.ubicacion,
  causa_id         uuid references public.causas (id),
  costo_unitario   numeric(12, 2) check (costo_unitario is null or costo_unitario >= 0),
  proveedor        text,
  documento_ref    text,
  nota             text,
  -- cuándo ocurrió (puede ser anterior a creado_en)
  fecha_movimiento timestamptz not null,
  conteo_id        uuid references public.conteos (id),
  -- si es una reversión, apunta al movimiento original. unique: no se revierte dos veces
  revierte_id      uuid unique references public.movimientos (id),
  creado_por       uuid not null references public.perfiles (id),

  -- Origen y destino válidos por tipo (§2.2). Una reversión invierte los del original,
  -- y esa coherencia la valida revertir_movimiento().
  constraint movimientos_origen_destino_valido check (
    origen is distinct from destino
    and (origen is not null or destino is not null)
    and (
      revierte_id is not null
      or (tipo = 'compra'           and origen is null       and destino = 'bodega')
      or (tipo = 'entrega'          and origen = 'bodega'     and destino = 'en_uso')
      or (tipo = 'envio_lavanderia' and origen = 'en_uso'     and destino = 'lavanderia')
      or (tipo = 'retorno'          and origen = 'lavanderia' and destino = 'bodega')
      or (tipo in ('baja', 'perdida') and origen is not null  and destino is null)
      or (tipo = 'ajuste'           and ((origen is null) <> (destino is null)))
    )
  ),
  -- la causa es obligatoria en baja y pérdida, y solo ahí
  constraint movimientos_causa_segun_tipo check (
    (causa_id is not null) = (tipo in ('baja', 'perdida'))
  ),
  constraint movimientos_proveedor_solo_compra check (
    tipo = 'compra' or (proveedor is null and documento_ref is null)
  ),
  constraint movimientos_conteo_solo_ajuste check (
    (conteo_id is not null) = (tipo = 'ajuste' and revierte_id is null)
  )
);

create index movimientos_saldo_idx on public.movimientos (tipo_toalla_id, fecha_movimiento);
create index movimientos_fecha_idx on public.movimientos (fecha_movimiento desc);
create index movimientos_lote_idx on public.movimientos (lote_id);

-- ---------------------------------------------------------------------------
-- perdidas_historicas: informativo, no participa en ningún saldo
-- ---------------------------------------------------------------------------
create table public.perdidas_historicas (
  id               uuid primary key default gen_random_uuid(),
  creado_en        timestamptz not null default now(),
  mes              date not null check (mes = date_trunc('month', mes)::date),
  -- null si el dato histórico no distingue tipo
  tipo_toalla_id   uuid references public.tipos_toalla (id),
  causa_id         uuid references public.causas (id),
  cantidad         int not null check (cantidad > 0),
  naturaleza       public.naturaleza_historico not null,
  costo_estimado   numeric(12, 2) check (costo_estimado is null or costo_estimado >= 0),
  fuente           text,
  nota             text,
  creado_por       uuid not null references public.perfiles (id),
  actualizado_por  uuid references public.perfiles (id),
  actualizado_en   timestamptz
);
