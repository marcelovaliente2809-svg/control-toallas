-- PLAN.md §2.4 regla 8: las causas marcadas "requiere habitación" la exigen en la base.
begin;
select no_plan();

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000005a1', 'admin5@test.local', '{"rol":"admin"}',        '{"nombre":"Admin"}'),
  ('00000000-0000-0000-0000-0000000005c1', 'hk5@test.local',    '{"rol":"housekeeping"}', '{"nombre":"HK"}');

-- Ayudas solo para esta transacción
create function public.t_linea(p_cantidad int, p_costo numeric default null) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
    'tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'),
    'cantidad', p_cantidad, 'costo_unitario', p_costo)))
$$;
create function public.t_salida(
  p_causa text, p_habitacion text default null, p_tipo public.tipo_movimiento default 'perdida'
) returns uuid language sql as $$
  select public.registrar_lote(p_tipo, public.t_linea(1), null,
    (select id from public.causas where nombre = p_causa), 'bodega', null, p_habitacion)
$$;
create function public.t_causa(p_causa text, p_requiere boolean default null) returns uuid language sql as $$
  select public.guardar_causa(p_causa, (select id from public.causas where nombre = p_causa),
    null, true, p_requiere)
$$;
grant execute on function public.t_linea(int, numeric),
  public.t_salida(text, text, public.tipo_movimiento), public.t_causa(text, boolean) to authenticated;

select is(
  (select string_agg(nombre, ',') from public.causas where requiere_habitacion),
  'Huésped se la llevó', 'solo la causa de robo por cliente queda marcada');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}', true);
set local role authenticated;
select public.registrar_recepcion(public.crear_orden_compra(public.t_linea(20, 4)), public.t_linea(20));

-- ------------------------------------------------------------ housekeeping
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005c1","role":"authenticated"}', true);
set local role authenticated;

select throws_like($$ select public.t_salida('Huésped se la llevó') $$,
  '%requiere el número de habitación%', 'sin habitación no se registra');
select throws_like($$ select public.t_salida('Huésped se la llevó', E' \t ') $$,
  '%requiere el número de habitación%', 'solo espacios no cuenta');
select throws_like($$ select public.t_salida('Huésped se la llevó', repeat('9', 21)) $$,
  '%20 caracteres%', 'la habitación tiene un largo máximo');
select throws_like($$ select public.t_salida('Extravío interno', '204') $$,
  '%no lleva habitación%', 'una causa sin marca no la admite');
select throws_like($$
  select public.registrar_lote('entrega', public.t_linea(1), null, null, null, null, '204')
$$, '%Solo las bajas y pérdidas%', 'una entrega no lleva habitación');

select lives_ok($$ select public.t_salida('Huésped se la llevó', ' 204 ') $$, 'con habitación se registra');
select is(
  (select habitacion from public.v_movimientos where tipo = 'perdida'),
  '204', 'se guarda sin espacios y housekeeping la ve');
select lives_ok($$ select public.t_salida('Rotura', null, 'baja') $$, 'sin marca no se pide');

-- ------------------------------------------------------------------- admin
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}', true);
set local role authenticated;

select public.revertir_movimiento((select id from public.movimientos where tipo = 'perdida'), 'apareció');
select is(
  (select habitacion from public.v_movimientos where revierte_id is not null),
  '204', 'la reversión conserva la habitación');

-- Marcar después una causa no impide revertir lo que se registró sin habitación
select public.t_causa('Rotura', true);
select lives_ok($$
  select public.revertir_movimiento((select id from public.movimientos where tipo = 'baja'), 'error')
$$, 'se revierte un movimiento anterior a la marca');
select throws_like($$ select public.t_salida('Rotura', null, 'baja') $$,
  '%requiere el número de habitación%', 'marcar una causa la vuelve obligatoria, también en bajas');

select public.t_causa('Rotura');
select is(
  (select requiere_habitacion from public.causas where nombre = 'Rotura'),
  true, 'guardar sin indicar la marca la conserva');
select public.t_causa('Rotura', false);
select lives_ok($$ select public.t_salida('Rotura', null, 'baja') $$, 'al quitar la marca ya no se pide');

select public.guardar_causa('Se la llevó el cliente', null, 'perdida', true, true);
select throws_like($$ select public.t_salida('Se la llevó el cliente') $$,
  '%requiere el número de habitación%', 'una causa nueva puede nacer marcada');

-- El CHECK de la tabla vale también fuera de las funciones
reset role;
select throws_ok($$
  insert into public.movimientos (lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, habitacion, fecha_movimiento, creado_por)
  select gen_random_uuid(), 'entrega', id, 1, 'bodega', 'en_uso', '204', now(), '00000000-0000-0000-0000-0000000005a1'
  from public.tipos_toalla limit 1
$$, '23514', null, 'la tabla no admite habitación en una entrega');

select * from finish();
rollback;
