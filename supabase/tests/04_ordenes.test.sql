-- Órdenes de compra y recepción (PLAN.md §2.4 reglas 6 y 7, §3 y §5.5).
begin;
select no_plan();

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000004a1', 'admin4@test.local',    '{"rol":"admin"}',        '{"nombre":"Admin"}'),
  ('00000000-0000-0000-0000-0000000004b1', 'compras4@test.local',  '{"rol":"compras"}',      '{"nombre":"Compras"}'),
  ('00000000-0000-0000-0000-0000000004c1', 'hk4@test.local',       '{"rol":"housekeeping"}', '{"nombre":"HK"}'),
  ('00000000-0000-0000-0000-0000000004d1', 'inactivo4@test.local', '{"rol":"compras"}',      '{"nombre":"Inactivo"}');
update public.perfiles set activo = false where id = '00000000-0000-0000-0000-0000000004d1';

-- Compra anterior a las órdenes: se inserta como quedó en la base, sin recepción
alter table public.movimientos drop constraint movimientos_compra_con_recepcion;
insert into public.movimientos (lote_id, tipo, tipo_toalla_id, cantidad, destino, costo_unitario, fecha_movimiento, creado_por)
values (gen_random_uuid(), 'compra', (select id from public.tipos_toalla where nombre = 'Toalla de piso'),
        10, 'bodega', 4, now() - interval '30 days', '00000000-0000-0000-0000-0000000004b1');
alter table public.movimientos
  add constraint movimientos_compra_con_recepcion check (
    tipo <> 'compra' or revierte_id is not null or recepcion_id is not null
  ) not valid;

-- Ayudas solo para esta transacción
create function public.t_tipo(p_nombre text) returns uuid language sql as
  $$ select id from public.tipos_toalla where nombre = 'Toalla de ' || p_nombre $$;
create function public.t_l(p_nombre text, p_cantidad int, p_costo numeric default null) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
    'tipo_toalla_id', public.t_tipo(p_nombre), 'cantidad', p_cantidad, 'costo_unitario', p_costo)))
$$;
create function public.t_costo(p_nombre text, p_costo numeric) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('tipo_toalla_id', public.t_tipo(p_nombre), 'costo_unitario', p_costo))
$$;
create function public.t_orden(p_numero_desde_el_final int default 0) returns uuid language sql as
  $$ select id from public.ordenes_compra order by numero desc offset p_numero_desde_el_final limit 1 $$;
create function public.t_recepcion(p_cantidad int) returns uuid language sql as
  $$ select recepcion_id from public.movimientos
     where cantidad = p_cantidad and recepcion_id is not null and revierte_id is null $$;
create function public.t_bodega(p_nombre text) returns int language sql as
  $$ select cantidad from public.v_saldos where ubicacion = 'bodega' and tipo_toalla_id = public.t_tipo(p_nombre) $$;
create function public.t_linea_orden(p_nombre text) returns text language sql as $$
  select format('%s/%s/%s/%s', cantidad, recibida, cerrada, pendiente)
  from public.v_orden_lineas where orden_id = public.t_orden() and tipo_toalla_id = public.t_tipo(p_nombre)
$$;
create function public.t_estado() returns text language sql as
  $$ select estado from public.v_ordenes where id = public.t_orden() $$;
grant execute on function
  public.t_tipo(text), public.t_l(text, int, numeric), public.t_costo(text, numeric), public.t_orden(int),
  public.t_recepcion(int), public.t_bodega(text), public.t_linea_orden(text), public.t_estado()
to authenticated;

-- ================================================================= compras
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b1","role":"authenticated"}', true);
set local role authenticated;

select throws_like($$ select public.registrar_lote('compra', public.t_l('baño', 1)) $$,
  '%crea una orden de compra%', 'ya no se registra una compra directa');
select throws_like($$ select public.crear_orden_compra(public.t_l('baño', 100)) $$,
  '%costo unitario%', 'la orden exige costo');
select throws_like($$ select public.crear_orden_compra(public.t_l('baño', 100, 5), (now() + interval '2 days')::date) $$,
  '%no puede ser futura%', 'la fecha del pedido no es futura');
select lives_ok($$ select public.crear_orden_compra(public.t_l('baño', 100, 5), null, 'Textiles SA', 'P-1', 'urgente') $$,
  'compras crea una orden');

select is(public.t_bodega('baño'), 0, 'pedir 100 no mueve bodega');
select is(public.costo_promedio(public.t_tipo('baño')), null, 'lo pendiente no entra al costo promedio');
select is(public.t_estado(), 'en_pedido', 'la orden queda en pedido');
select is((select cantidad from public.v_en_pedido where tipo_toalla_id = public.t_tipo('baño')), 100, 'v_en_pedido muestra 100');
select is((select monto from public.v_ordenes where id = public.t_orden()), 500.00, 'compras ve el total pedido');
select throws_ok($$ select public.registrar_recepcion(public.t_orden(), public.t_l('baño', 1)) $$,
  '42501', null, 'compras no puede registrar lo recibido');

-- ============================================================ housekeeping
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004c1","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$ select public.crear_orden_compra(public.t_l('baño', 1, 1)) $$,
  '42501', null, 'housekeeping no crea órdenes');
select throws_like($$ select public.registrar_recepcion(public.t_orden(), public.t_l('baño', 101)) $$,
  '%quedan 100 pendientes%', 'no se recibe más de lo pendiente');
select throws_like($$ select public.registrar_recepcion(public.t_orden(), public.t_l('mano', 1)) $$,
  '%no está en la orden%', 'solo tipos de la orden');
select throws_like($$ select public.registrar_recepcion(public.t_orden(), public.t_l('baño', 1, 9)) $$,
  '%entera mayor que 0%', 'la recepción no admite costo');
select throws_like($$ select public.registrar_recepcion(public.t_orden(), public.t_l('baño', 1), now() - interval '2 days') $$,
  '%anterior a la fecha del pedido%', 'no se recibe antes de pedir');
select throws_like($$ select public.registrar_recepcion(public.t_orden(), public.t_l('baño', 1), now() - interval '7 days') $$,
  '%5 días de atraso%', 'la recepción respeta el límite de atraso');
select is((select count(*)::int from public.recepciones), 0, 'un intento rechazado no deja recepción');

select lives_ok($$ select public.registrar_recepcion(public.t_orden(), public.t_l('baño', 60), null, 'G-1') $$,
  'recibe 60');
select is(public.t_bodega('baño'), 60, 'lo recibido entra a bodega');
select is(public.t_estado(), 'parcial', 'la orden queda parcial');
select is(public.t_linea_orden('baño'), '100/60/0/40', 'pedida/recibida/cerrada/pendiente');
select lives_ok($$ select public.registrar_recepcion(public.t_orden(), public.t_l('baño', 30)) $$, 'recibe 30 más');
select is(public.t_bodega('baño'), 90, 'recibir 60 y luego 30 deja bodega en 90');

-- Lo que housekeeping no puede
select is((select count(*)::int from public.v_ordenes where monto is not null), 0, 'housekeeping no ve el total de la orden');
select is((select count(*)::int from public.v_orden_lineas where costo_unitario is not null), 0, 'ni el costo de las líneas');
select is((select count(*)::int from public.v_movimientos where costo_unitario is not null or costo_vigente is not null), 0,
  'ni costos en los movimientos');
select throws_ok($$ select costo_unitario from public.orden_compra_lineas $$,
  '42501', null, 'ni leyendo la tabla directo');
select throws_ok($$ select * from public._orden_lineas_calculo $$, '42501', null, 'las vistas internas no son accesibles');
select throws_ok($$ select * from public._costos_corregidos $$, '42501', null, 'ni la de costos corregidos');
select throws_ok($$ select public._validar_fecha_movimiento(now(), 'admin') $$, '42501', null, 'ni las funciones internas');
select throws_ok($$ select public.revisar_recepcion(public.t_recepcion(60), 'conforme') $$,
  '42501', null, 'housekeeping no revisa');
select throws_ok($$ select public.cerrar_pendiente(public.t_orden(), 'x') $$,
  '42501', null, 'housekeeping no cierra');
select throws_ok($$ update public.ordenes_compra set proveedor = 'x' $$, '42501', null, 'nadie edita una orden por la API');
select throws_ok($$
  insert into public.orden_cierres (orden_id, tipo_toalla_id, cantidad, motivo, creado_por)
  values (public.t_orden(), public.t_tipo('baño'), 1, 'x', auth.uid())
$$, '42501', null, 'no se inserta directo');

-- ================================================================= compras
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b1","role":"authenticated"}', true);
set local role authenticated;

select is(public.costo_promedio(public.t_tipo('baño')), 5.00, '60 y 30 a 5.00 dan 5.00');
select is((select por_revisar from public.v_ordenes where id = public.t_orden()), 2, 'dos recepciones por revisar');
select throws_like($$ select public.revisar_recepcion(public.t_recepcion(60), 'con_novedad', '  ') $$,
  '%Describe la novedad%', 'la novedad exige nota');
select throws_like($$ select public.revisar_recepcion(public.t_recepcion(60), 'conforme', null, public.t_costo('baño', 6)) $$,
  '%motivo del cambio de costo es obligatorio%', 'corregir el costo exige motivo');
select throws_like($$ select public.revisar_recepcion(public.t_recepcion(60), 'conforme', null, public.t_costo('baño', 5), 'x') $$,
  '%ya es ese%', 'un costo igual al vigente se rechaza');
select throws_like($$ select public.revisar_recepcion(public.t_recepcion(60), 'conforme', null, public.t_costo('mano', 6), 'x') $$,
  '%en esta recepción%', 'no se corrige un tipo que no llegó');
select throws_like($$ select public.revisar_recepcion(public.t_recepcion(60), 'conforme', null, null, 'x') $$,
  '%ningún costo facturado%', 'un motivo sin costo se rechaza');
select is((select count(*)::int from public.recepcion_revisiones), 0, 'un intento rechazado no deja revisión');

select lives_ok($$ select public.revisar_recepcion(public.t_recepcion(60), 'con_novedad', 'factura distinta') $$, 'marca con novedad');
select is(public.t_bodega('baño'), 90, 'la novedad no toca el saldo');
select lives_ok($$ select public.revisar_recepcion(public.t_recepcion(60), 'conforme', null, public.t_costo('baño', 6), 'factura F-9') $$,
  'corrige el costo y pasa a conforme');
select is((select resultado::text from public.v_recepciones where id = public.t_recepcion(60)), 'conforme', 'vale la última revisión');
select is((select count(*)::int from public.recepcion_revisiones where recepcion_id = public.t_recepcion(60)), 2, 'queda el historial');
-- (60 x 6 + 30 x 5) / 90
select is(public.costo_promedio(public.t_tipo('baño')), 5.67, 'el promedio usa el costo corregido');
select is(
  (select format('%s/%s', costo_unitario, costo_vigente) from public.v_movimientos where cantidad = 60),
  '5.00/6.00', 'el movimiento conserva el original y expone el vigente');
select lives_ok($$ select public.revisar_recepcion(public.t_recepcion(60), 'conforme') $$, 'otra revisión sin costo');
select is(public.costo_promedio(public.t_tipo('baño')), 5.67, 'una revisión sin costo conserva el vigente');

-- ====================================== costo corregido con toallas fuera
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004c1","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.revision_costos), 0, 'housekeeping no lee las correcciones de costo (RLS)');
select public.registrar_lote('entrega', public.t_l('baño', 90));
select is(public.t_bodega('baño'), 0, 'las toallas salen de bodega');
select public.registrar_lote('perdida', public.t_l('baño', 2), null,
  (select id from public.causas where nombre = 'Extravío interno'), 'en_uso');

reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.revisar_recepcion(public.t_recepcion(60), 'conforme', null, public.t_costo('baño', 8), 'nota de débito') $$,
  'corrige otra vez con la bodega en 0');
-- (60 x 8 + 30 x 5) / 90
select is(public.costo_promedio(public.t_tipo('baño')), 7.00, 'vale la última corrección, aunque no haya stock en bodega');
select is((select costo_vigente from public.v_movimientos where tipo = 'perdida'), 5.67, 'la pérdida ya registrada conserva su foto');
select is(public.t_bodega('baño'), 0, 'corregir el costo no toca el saldo');

reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004c1","role":"authenticated"}', true);
set local role authenticated;
select public.registrar_lote('perdida', public.t_l('baño', 1), null,
  (select id from public.causas where nombre = 'Causa desconocida'), 'en_uso');

reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004b1","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select costo_unitario from public.v_movimientos where tipo = 'perdida' and cantidad = 1), 7.00,
  'una pérdida nueva usa el promedio corregido');

-- ================================================================== cierre
select throws_like($$ select public.cerrar_pendiente(public.t_orden(), '  ') $$, '%motivo es obligatorio%', 'cerrar exige motivo');
select is(public.cerrar_pendiente(public.t_orden(), 'el proveedor no tiene más'), 10, 'cierra los 10 pendientes');
select is(public.t_estado(), 'cerrada', 'cerrar 10 con motivo cierra la orden');
select is(public.t_linea_orden('baño'), '100/90/10/0', 'quedan 10 cerradas');
select is((select count(*)::int from public.v_en_pedido), 0, 'ya no hay nada en pedido');
select throws_like($$ select public.cerrar_pendiente(public.t_orden(), 'otra vez') $$, '%nada pendiente%', 'no se cierra dos veces');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004c1","role":"authenticated"}', true);
set local role authenticated;
select throws_like($$ select public.registrar_recepcion(public.t_orden(), public.t_l('baño', 1)) $$,
  '%quedan 0 pendientes%', 'en una orden cerrada no se recibe');

-- ============================== cierre por tipo, cancelación y reversión
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004a1","role":"authenticated"}', true);
set local role authenticated;

select public.crear_orden_compra(public.t_l('mano', 20, 2) || public.t_l('piscina', 5, 9));
select is(public.cerrar_pendiente(public.t_orden(), 'descontinuada', public.t_tipo('piscina')), 5, 'cierra un solo tipo');
select is(public.t_estado(), 'en_pedido', 'la otra línea sigue en pedido');
select public.registrar_recepcion(public.t_orden(), public.t_l('mano', 20));
select is(public.t_estado(), 'cerrada', 'con algo cerrado y lo demás recibido queda cerrada');

select lives_ok($$
  select public.revertir_movimiento(
    (select id from public.movimientos where recepcion_id = public.t_recepcion(20) and revierte_id is null), 'eran 15')
$$, 'el admin revierte una recepción');
select is(public.t_linea_orden('mano'), '20/0/0/20', 'la cantidad vuelve a quedar pendiente');
select is(public.t_estado(), 'en_pedido', 'la orden se reabre');
select is(public.t_bodega('mano'), 0, 'y sale de bodega');
select is(
  (select count(*)::int from public.v_recepciones where orden_id = public.t_orden() and revertida), 1,
  'la recepción queda marcada como revertida');
select is((select por_revisar from public.v_ordenes where id = public.t_orden()), 0, 'una revertida no queda por revisar');
select throws_like($$
  select public.revisar_recepcion((select id from public.v_recepciones where revertida), 'conforme')
$$, '%fue revertida%', 'ni se puede revisar');
select lives_ok($$ select public.registrar_recepcion(public.t_orden(), public.t_l('mano', 15)) $$, 'se registra la cantidad correcta');
select lives_ok($$ select public.revisar_recepcion(public.t_recepcion(15), 'conforme', null, public.t_costo('mano', 3), 'factura') $$,
  'admin también corrige costos');
select is(public.costo_promedio(public.t_tipo('mano')), 3.00, 'lo revertido no cuenta en el promedio');

select public.crear_orden_compra(public.t_l('piscina', 7, 9));
select is(public.cerrar_pendiente(public.t_orden(), 'pedido duplicado'), 7, 'cancela una orden sin entregas');
select is(public.t_estado(), 'cancelada', 'sin nada recibido queda cancelada');

-- Tipo desactivado después de pedirlo: se puede recibir
select public.crear_orden_compra(public.t_l('piscina', 4, 9));
select public.guardar_tipo_toalla('Toalla de piscina', public.t_tipo('piscina'), false);
select lives_ok($$ select public.registrar_recepcion(public.t_orden(), public.t_l('piscina', 4)) $$,
  'se recibe lo ya pedido aunque el tipo esté desactivado');
select is(public.t_estado(), 'recibida', 'todo llegó: recibida');
select throws_like($$ select public.crear_orden_compra(public.t_l('piscina', 1, 9)) $$, '%desactivado%', 'pero no se pide de nuevo');

-- ================================================ compra anterior a las órdenes
select lives_ok($$
  select public.revertir_movimiento(
    (select id from public.movimientos where tipo = 'compra' and recepcion_id is null and revierte_id is null), 'no había llegado')
$$, 'una compra anterior (sin orden) se sigue pudiendo revertir');
select is(public.t_bodega('piso'), 0, 'y sale de bodega');

-- ================================================================== inactivo
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004d1","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.v_ordenes), 0, 'un usuario desactivado no ve órdenes');
select is((select count(*)::int from public.ordenes_compra), 0, 'tampoco en la tabla');
select is((select count(*)::int from public.v_en_pedido), 0, 'ni lo pendiente');
select throws_ok($$ select public.crear_orden_compra(public.t_l('baño', 1, 1)) $$, '42501', null, 'ni crea órdenes');

reset role;
set local role anon;
select throws_ok($$ select 1 from public.v_ordenes $$, '42501', null, 'anon no lee órdenes');
select throws_ok($$ select 1 from public.revision_costos $$, '42501', null, 'anon no lee correcciones');

-- ===================================================== solo inserción (dueño)
reset role;
select throws_ok($$ update public.ordenes_compra set nota = 'x' $$, '23001', null, 'la orden no se edita');
select throws_ok($$ update public.orden_compra_lineas set costo_unitario = 1 $$, '23001', null, 'ni sus líneas');
select throws_ok($$ delete from public.recepciones $$, '23001', null, 'ni se borra una recepción');
select throws_ok($$ update public.recepcion_revisiones set resultado = 'conforme' $$, '23001', null, 'ni una revisión');
select throws_ok($$ update public.revision_costos set costo_unitario = 1 $$, '23001', null, 'ni una corrección de costo');
select throws_ok($$ delete from public.orden_cierres $$, '23001', null, 'ni un cierre');
select throws_ok($$ truncate public.revision_costos, public.orden_cierres $$, '23001', null, 'tampoco truncate');
set local role service_role;
select throws_ok($$ update public.ordenes_compra set nota = 'x' $$, '23001', null, 'ni con service_role');
reset role;

-- ============================================================== constraints
select throws_ok($$
  insert into public.movimientos (lote_id, tipo, tipo_toalla_id, cantidad, destino, fecha_movimiento, creado_por)
  values (gen_random_uuid(), 'compra', public.t_tipo('baño'), 1, 'bodega', now(), '00000000-0000-0000-0000-0000000004a1')
$$, '23514', null, 'CHECK: una compra nueva exige recepción');

select * from finish();
rollback;
