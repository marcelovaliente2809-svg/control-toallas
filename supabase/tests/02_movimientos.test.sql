-- Criterio de la fase 3 (PLAN.md §7): compra -> entrega -> lavandería -> retorno ->
-- pérdida deja los saldos correctos. Además: reversiones y reglas que la UI refleja.
begin;
select no_plan();

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000002a1', 'admin3@test.local',   '{"rol":"admin"}',        '{"nombre":"Admin"}'),
  ('00000000-0000-0000-0000-0000000002b1', 'compras3@test.local', '{"rol":"compras"}',      '{"nombre":"Compras"}'),
  ('00000000-0000-0000-0000-0000000002c1', 'hk3@test.local',      '{"rol":"housekeeping"}', '{"nombre":"HK"}');

-- Ayudas solo para esta transacción
create function public.t_linea(p_cantidad int, p_costo numeric default null) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
    'tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de mano'),
    'cantidad', p_cantidad, 'costo_unitario', p_costo)))
$$;
create function public.t_saldos() returns text language sql as $$
  select string_agg(cantidad::text, ',' order by ubicacion) from public.v_saldos
  where tipo_toalla_id = (select id from public.tipos_toalla where nombre = 'Toalla de mano')
$$;
-- Pide y recibe (el admin puede hacer las dos cosas)
create function public.t_comprar(p_cantidad int, p_costo numeric) returns void language sql as $$
  select public.registrar_recepcion(
    public.crear_orden_compra(public.t_linea(p_cantidad, p_costo)),
    public.t_linea(p_cantidad));
$$;
grant execute on function public.t_linea(int, numeric), public.t_saldos(), public.t_comprar(int, numeric) to authenticated;

-- ------------------------------------------------------------------- admin
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000002a1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.t_comprar(100, 2.50) $$, 'compra recibida de 100 a 2.50');
select lives_ok($$ select public.t_comprar(100, 3.50) $$, 'compra recibida de 100 a 3.50');

-- ----------------------------------------------------------------- compras
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000002b1","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select public.costo_promedio(id) from public.tipos_toalla where nombre = 'Toalla de mano'),
  3.00, 'costo promedio ponderado');
select throws_ok($$
  select public.registrar_lote('baja', public.t_linea(1), null,
    (select id from public.causas where nombre = 'Rotura'), 'en_uso')
$$, '42501', null, 'compras no registra bajas fuera de bodega');

-- ------------------------------------------------------------ housekeeping
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000002c1","role":"authenticated"}', true);
set local role authenticated;
select public.registrar_lote('entrega', public.t_linea(60));
select public.registrar_lote('envio_lavanderia', public.t_linea(40));
select public.registrar_lote('retorno', public.t_linea(30));
select public.registrar_lote('perdida', public.t_linea(5), null,
  (select id from public.causas where nombre = 'Extravío en lavandería'), 'lavanderia');
-- bodega 200-60+30=170, en uso 60-40=20, lavandería 40-30-5=5
select is(public.t_saldos(), '170,20,5', 'el ciclo completo deja los saldos correctos');
select is(
  (select public.costo_promedio(id) from public.tipos_toalla where nombre = 'Toalla de mano'),
  null, 'housekeeping no obtiene el costo promedio');
select throws_like($$ select public.registrar_lote('envio_lavanderia', public.t_linea(1000)) $$,
  '%en habitación: hay 20%', 'el error llama «habitación» a en_uso');

-- ------------------------------------------------------------------- admin
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000002a1","role":"authenticated"}', true);
set local role authenticated;

select is(
  (select costo_unitario from public.v_movimientos where tipo = 'perdida' and revierte_id is null),
  3.00, 'la pérdida guarda una foto del costo promedio');

select throws_like($$
  select public.revertir_movimiento((select id from public.movimientos where tipo = 'compra' limit 1), '  ')
$$, '%motivo%', 'revertir exige motivo');

select public.revertir_movimiento((select id from public.movimientos where tipo = 'perdida'), 'aparecieron');
select is(public.t_saldos(), '170,20,10', 'revertir la pérdida devuelve las toallas');
select isnt(
  (select revertido_por_id from public.v_movimientos where tipo = 'perdida' and revierte_id is null),
  null, 'el original queda enlazado a su reversión');

select throws_like($$
  select public.revertir_movimiento((select id from public.movimientos where tipo = 'entrega'), 'error')
$$, '%saldo negativo%', 'no se revierte si dejaría una ubicación en negativo');

-- Tipo desactivado: no admite movimientos nuevos
select public.guardar_tipo_toalla('Toalla de mano', (select id from public.tipos_toalla where nombre = 'Toalla de mano'), false);
select throws_like($$ select public.registrar_lote('entrega', public.t_linea(1)) $$, '%desactivado%', 'un tipo desactivado no se registra');

select * from finish();
rollback;
