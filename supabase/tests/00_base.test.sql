-- Reglas de la base (PLAN.md §2.4 y §3): inmutabilidad, permisos por rol, saldo negativo,
-- costos ocultos a housekeeping y conteos aprobados.
-- Ejecutar con: npx supabase test db   (requiere `supabase start`, es decir Docker)
--
-- Misma lógica que se verificó con 125 comprobaciones en PGlite. Este archivo en sí
-- todavía no se ha corrido contra un Postgres de Supabase.
begin;
select no_plan();

-- Usuarios: el trigger crea el perfil con el rol de app_metadata
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.local',   '{"rol":"admin"}',        '{"nombre":"Admin"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'compras@test.local', '{"rol":"compras"}',      '{"nombre":"Compras"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'hk@test.local',      '{"rol":"housekeeping"}', '{"nombre":"HK"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'inactivo@test.local','{"rol":"housekeeping"}', '{"nombre":"Inactivo"}'),
  ('00000000-0000-0000-0000-0000000000e1', 'sinrol@test.local',  '{}',                     '{}');
update public.perfiles set activo = false where id = '00000000-0000-0000-0000-0000000000d1';

select is((select rol::text from public.perfiles where id = '00000000-0000-0000-0000-0000000000a1'), 'admin', 'el perfil toma el rol de app_metadata');
select is((select rol::text from public.perfiles where id = '00000000-0000-0000-0000-0000000000e1'), 'housekeeping', 'sin rol explícito nace housekeeping');
select is((select nombre from public.perfiles where id = '00000000-0000-0000-0000-0000000000e1'), 'sinrol', 'sin nombre se usa la parte local del correo');

-- ------------------------------------------------------------------ compras
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$
  select public.crear_orden_compra(
    jsonb_build_array(jsonb_build_object(
      'tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'),
      'cantidad', 100, 'costo_unitario', 5)),
    null, 'Textiles SA', 'F-001')
$$, 'compras crea una orden de compra');

-- El stock entra cuando housekeeping registra lo recibido
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$
  select public.registrar_recepcion(
    (select id from public.ordenes_compra),
    jsonb_build_array(jsonb_build_object(
      'tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'),
      'cantidad', 100)))
$$, 'housekeeping registra lo recibido');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$
  select public.registrar_lote('entrega',
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'), 'cantidad', 1)))
$$, '42501', null, 'compras no puede registrar entregas');

select throws_ok($$ select public.revertir_movimiento(gen_random_uuid(), 'x') $$, '42501', null, 'compras no puede revertir');

select is(
  (select count(*)::int from public.v_movimientos where costo_unitario is not null),
  1, 'compras ve los costos en v_movimientos');

-- ------------------------------------------------------------ housekeeping
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$
  select public.crear_orden_compra(
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'), 'cantidad', 1, 'costo_unitario', 5)))
$$, '42501', null, 'housekeeping no puede crear órdenes de compra');

select lives_ok($$
  select public.registrar_lote('entrega',
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'), 'cantidad', 30)))
$$, 'housekeeping registra una entrega');

select is(
  (select cantidad from public.v_saldos where ubicacion = 'bodega' and tipo_toalla_id = (select id from public.tipos_toalla where nombre = 'Toalla de baño')),
  70, 'el saldo de bodega se calcula desde los movimientos (100 - 30)');
select is(
  (select cantidad from public.v_saldos where ubicacion = 'en_uso' and tipo_toalla_id = (select id from public.tipos_toalla where nombre = 'Toalla de baño')),
  30, 'el saldo en uso es 30');

select throws_like($$
  select public.registrar_lote('envio_lavanderia',
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'), 'cantidad', 31)))
$$, '%No hay suficientes%', 'no se puede dejar una ubicación en saldo negativo');

select throws_like($$
  select public.registrar_lote('baja',
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'), 'cantidad', 1)),
    null, null, 'en_uso')
$$, '%causa es obligatoria%', 'una baja sin causa se rechaza');

select throws_like($$
  select public.registrar_lote('entrega',
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'), 'cantidad', 1)),
    now() - interval '7 days')
$$, '%5 días de atraso%', 'housekeeping no puede registrar con más de 5 días de atraso');

select throws_like($$
  select public.registrar_lote('entrega',
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla where nombre = 'Toalla de baño'), 'cantidad', 1)),
    now() + interval '1 day')
$$, '%futura%', 'no se aceptan fechas futuras');

select is(
  (select count(*)::int from public.v_movimientos where costo_unitario is not null),
  0, 'housekeeping NO ve costos en v_movimientos');
select throws_ok($$ select costo_unitario from public.movimientos $$, '42501', null, 'housekeeping no puede leer costo_unitario directo de la tabla');
select is((select count(*)::int from public.perdidas_historicas), 0, 'housekeeping no ve el histórico de pérdidas (RLS)');

-- --------------------------------------------------- inmutabilidad (API)
select throws_ok($$ update public.movimientos set cantidad = 999 $$, '42501', null, 'authenticated no puede editar movimientos');
select throws_ok($$ delete from public.movimientos $$, '42501', null, 'authenticated no puede borrar movimientos');
select throws_ok($$ truncate public.movimientos $$, '42501', null, 'authenticated no puede truncar movimientos');
select throws_ok($$
  insert into public.movimientos (lote_id, tipo, tipo_toalla_id, cantidad, destino, fecha_movimiento, creado_por)
  values (gen_random_uuid(), 'compra', (select id from public.tipos_toalla limit 1), 1, 'bodega', now(), auth.uid())
$$, '42501', null, 'authenticated no puede insertar movimientos directo (solo por RPC)');
select throws_ok($$ update public.perfiles set rol = 'admin' $$, '42501', null, 'nadie se cambia el rol con UPDATE directo');
select throws_ok($$ select public.actualizar_perfil(auth.uid(), 'x', 'admin', true) $$, '42501', null, 'housekeeping no puede usar actualizar_perfil');
select throws_ok($$ select public._saldo_minimo(gen_random_uuid(), 'bodega', now(), -1) $$, '42501', null, 'las funciones internas no son accesibles');

-- ------------------------------------------------------------- inactivo
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
set local role authenticated;
select is(public.rol_actual()::text, null, 'rol_actual() es null para un usuario desactivado');
select is((select count(*)::int from public.v_saldos), 0, 'un usuario desactivado no ve saldos');
select is((select count(*)::int from public.movimientos), 0, 'un usuario desactivado no ve movimientos');
select throws_ok($$
  select public.registrar_lote('entrega',
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla limit 1), 'cantidad', 1)))
$$, '42501', null, 'un usuario desactivado no puede registrar');

-- ----------------------------------------------------------------- anon
reset role;
set local role anon;
select throws_ok($$ select 1 from public.movimientos $$, '42501', null, 'anon no puede leer movimientos');
select throws_ok($$ select 1 from public.perfiles $$, '42501', null, 'anon no puede leer perfiles');

-- ------------------------------------------------------------------ admin
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;

select throws_like($$
  select public.registrar_lote('ajuste',
    jsonb_build_array(jsonb_build_object('tipo_toalla_id', (select id from public.tipos_toalla limit 1), 'cantidad', 1)))
$$, '%ajustes solo se crean al aprobar un conteo%', 'ni el admin crea ajustes directo');

select lives_ok($$
  select public.revertir_movimiento((select id from public.movimientos where tipo = 'entrega' limit 1), 'error de digitación')
$$, 'el admin revierte una entrega');
select is(
  (select cantidad from public.v_saldos where ubicacion = 'bodega' and tipo_toalla_id = (select id from public.tipos_toalla where nombre = 'Toalla de baño')),
  100, 'tras revertir, la bodega vuelve a 100');
select throws_like($$
  select public.revertir_movimiento((select id from public.movimientos where tipo = 'entrega' and revierte_id is null limit 1), 'otra vez')
$$, '%ya fue revertido%', 'un movimiento no se revierte dos veces');
select throws_like($$
  select public.revertir_movimiento((select id from public.movimientos where revierte_id is not null limit 1), 'x')
$$, '%ya es una reversión%', 'no se revierte una reversión');

select throws_ok($$ select public.actualizar_perfil(auth.uid(), null, 'admin', false) $$, 'P0001', null, 'el admin no puede desactivarse a sí mismo');
select lives_ok($$ select public.actualizar_perfil('00000000-0000-0000-0000-0000000000c1', null, 'housekeeping', false) $$, 'el admin desactiva a un usuario');

-- --------------------------------------- triggers (aplican a cualquier rol)
reset role;
select throws_ok($$ update public.movimientos set nota = 'x' $$, '23001', null, 'el trigger bloquea UPDATE incluso al dueño');
select throws_ok($$ delete from public.movimientos $$, '23001', null, 'el trigger bloquea DELETE incluso al dueño');
select throws_ok($$ truncate public.movimientos $$, '23001', null, 'el trigger bloquea TRUNCATE incluso al dueño');
set local role service_role;
select throws_ok($$ update public.movimientos set nota = 'x' $$, '23001', null, 'el trigger bloquea UPDATE a service_role');
select throws_ok($$ delete from public.movimientos $$, '23001', null, 'el trigger bloquea DELETE a service_role');
reset role;

-- ----------------------------------------------------- conteos aprobados
insert into public.conteos (id, mes, fecha_corte, creado_por)
values ('11111111-1111-1111-1111-111111111111', date_trunc('month', now())::date, now() - interval '1 hour', '00000000-0000-0000-0000-0000000000a1');
insert into public.conteo_lineas (conteo_id, tipo_toalla_id, ubicacion, cantidad_contada, saldo_sistema)
values ('11111111-1111-1111-1111-111111111111', (select id from public.tipos_toalla limit 1), 'bodega', 10, 12);

select is((select diferencia from public.conteo_lineas where conteo_id = '11111111-1111-1111-1111-111111111111'), -2, 'diferencia = contado - sistema');
select lives_ok($$ update public.conteos set estado = 'aprobado' where id = '11111111-1111-1111-1111-111111111111' $$, 'un conteo puede pasar a aprobado');
select throws_ok($$ update public.conteos set nota_revision = 'x' where id = '11111111-1111-1111-1111-111111111111' $$, '23001', null, 'un conteo aprobado no se edita');
select throws_ok($$ delete from public.conteos where id = '11111111-1111-1111-1111-111111111111' $$, '23001', null, 'un conteo aprobado no se borra');
select throws_ok($$ update public.conteo_lineas set cantidad_contada = 99 $$, '23001', null, 'las líneas de un conteo aprobado no se editan');
select throws_ok($$ delete from public.conteo_lineas $$, '23001', null, 'las líneas de un conteo aprobado no se borran');

-- ------------------------------------------------------------ constraints
select throws_ok($$
  insert into public.movimientos (lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, fecha_movimiento, creado_por)
  values (gen_random_uuid(), 'entrega', (select id from public.tipos_toalla limit 1), 1, 'en_uso', 'bodega', now(), '00000000-0000-0000-0000-0000000000a1')
$$, '23514', null, 'CHECK: la entrega solo va de bodega a en_uso');
select throws_ok($$
  insert into public.movimientos (lote_id, tipo, tipo_toalla_id, cantidad, origen, fecha_movimiento, creado_por)
  values (gen_random_uuid(), 'baja', (select id from public.tipos_toalla limit 1), 1, 'bodega', now(), '00000000-0000-0000-0000-0000000000a1')
$$, '23514', null, 'CHECK: baja sin causa');

select * from finish();
rollback;
