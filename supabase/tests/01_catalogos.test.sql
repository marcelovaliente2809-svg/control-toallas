-- Catálogos: solo el admin escribe, y solo por RPC (PLAN.md §3).
begin;
select no_plan();

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001a1', 'admin2@test.local',   '{"rol":"admin"}',        '{"nombre":"Admin"}'),
  ('00000000-0000-0000-0000-0000000001b1', 'compras2@test.local', '{"rol":"compras"}',      '{"nombre":"Compras"}'),
  ('00000000-0000-0000-0000-0000000001c1', 'hk2@test.local',      '{"rol":"housekeeping"}', '{"nombre":"HK"}');

-- ------------------------------------------------------------ compras y HK
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000001b1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.guardar_tipo_toalla('Nueva') $$, '42501', null, 'compras no crea tipos');
select throws_ok($$ select public.guardar_causa('Nueva', null, 'baja') $$, '42501', null, 'compras no crea causas');

reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000001c1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.guardar_tipo_toalla('Nueva') $$, '42501', null, 'housekeeping no crea tipos');
select throws_ok($$ select public.mover_tipo_toalla(gen_random_uuid(), 1) $$, '42501', null, 'housekeeping no ordena tipos');
select throws_ok($$ select public.guardar_causa('Nueva', null, 'baja') $$, '42501', null, 'housekeeping no crea causas');

reset role;
set local role anon;
select throws_ok($$ select public.guardar_tipo_toalla('Nueva') $$, '42501', null, 'anon no ejecuta guardar_tipo_toalla');
select throws_ok($$ select public.mover_tipo_toalla(gen_random_uuid(), 1) $$, '42501', null, 'anon no ejecuta mover_tipo_toalla');
select throws_ok($$ select public.guardar_causa('Nueva', null, 'baja') $$, '42501', null, 'anon no ejecuta guardar_causa');

-- ------------------------------------------------------------------- admin
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000001a1","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$ insert into public.tipos_toalla (nombre) values ('directo') $$, '42501', null, 'ni el admin inserta directo en tipos_toalla');
select throws_ok($$ delete from public.causas $$, '42501', null, 'ni el admin borra causas');

select lives_ok($$ select public.guardar_tipo_toalla('  Toalla de spa  ') $$, 'el admin crea un tipo');
select is((select orden from public.tipos_toalla where nombre = 'Toalla de spa'), 5, 'el tipo nuevo va al final y sin espacios sobrantes');
select throws_like($$ select public.guardar_tipo_toalla('toalla de SPA') $$, '%Ya existe%', 'no se repiten nombres (sin distinguir mayúsculas)');
select throws_like($$ select public.guardar_tipo_toalla('   ') $$, '%obligatorio%', 'el nombre no puede quedar vacío');

select lives_ok($$
  select public.guardar_tipo_toalla('Toalla de sauna', (select id from public.tipos_toalla where nombre = 'Toalla de spa'), false)
$$, 'el admin renombra y desactiva');
select is((select activo from public.tipos_toalla where nombre = 'Toalla de sauna'), false, 'quedó desactivado');

select public.mover_tipo_toalla((select id from public.tipos_toalla where nombre = 'Toalla de sauna'), -1);
select is(
  (select array_agg(nombre order by orden) from public.tipos_toalla),
  array['Toalla de baño','Toalla de mano','Toalla de piso','Toalla de sauna','Toalla de piscina'],
  'mover sube un puesto');
select public.mover_tipo_toalla((select id from public.tipos_toalla where nombre = 'Toalla de baño'), -1);
select is((select orden from public.tipos_toalla where nombre = 'Toalla de baño'), 1, 'mover el primero hacia arriba no hace nada');

select lives_ok($$ select public.guardar_causa('Quemadura', null, 'baja') $$, 'el admin crea una causa');
select throws_like($$ select public.guardar_causa('quemadura', null, 'baja') $$, '%Ya existe%', 'no se repiten causas del mismo tipo');
select throws_like($$ select public.guardar_causa('Otra', null, 'compra') $$, '%baja o de pérdida%', 'una causa solo es de baja o de pérdida');
select throws_like($$
  select public.guardar_causa('Quemadura', (select id from public.causas where nombre = 'Quemadura'), 'perdida')
$$, '%No se puede cambiar%', 'no se reclasifica una causa');
select lives_ok($$
  select public.guardar_causa('Quemadura grave', (select id from public.causas where nombre = 'Quemadura'), null, false)
$$, 'el admin renombra y desactiva una causa');
select is((select activo from public.causas where nombre = 'Quemadura grave'), false, 'causa desactivada');

select * from finish();
rollback;
