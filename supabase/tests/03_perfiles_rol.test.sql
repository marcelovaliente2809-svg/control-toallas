-- Alta de usuarios en el mismo orden que Supabase Auth (admin createUser): primero el INSERT
-- con app_metadata solo de proveedor y después, en la misma transacción, un UPDATE que agrega
-- el rol. El perfil debe quedar con el rol pedido.
begin;
select no_plan();

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'nuevo-compras@test.local', '{"provider":"email","providers":["email"]}', '{"nombre":"Compras"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'nuevo-admin@test.local',   '{"provider":"email","providers":["email"]}', '{"nombre":"Admin"}'),
  ('00000000-0000-0000-0000-0000000000f3', 'a-mano@test.local',        '{"provider":"email","providers":["email"]}', '{}');

update auth.users set raw_app_meta_data = raw_app_meta_data || '{"rol":"compras"}'
 where id = '00000000-0000-0000-0000-0000000000f1';
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"rol":"admin"}'
 where id = '00000000-0000-0000-0000-0000000000f2';

select is((select rol::text from public.perfiles where id = '00000000-0000-0000-0000-0000000000f1'),
  'compras', 'el rol que llega después del insert se aplica (compras)');
select is((select rol::text from public.perfiles where id = '00000000-0000-0000-0000-0000000000f2'),
  'admin', 'el rol que llega después del insert se aplica (admin)');
select is((select rol::text from public.perfiles where id = '00000000-0000-0000-0000-0000000000f3'),
  'housekeeping', 'sin rol en app_metadata queda housekeeping');

-- A partir del alta manda perfiles: lo que cambie el admin no lo pisa app_metadata.
update public.perfiles set rol = 'housekeeping' where id = '00000000-0000-0000-0000-0000000000f1';

update auth.users set raw_app_meta_data = raw_app_meta_data || '{"providers":["email","google"]}'
 where id = '00000000-0000-0000-0000-0000000000f1';
select is((select rol::text from public.perfiles where id = '00000000-0000-0000-0000-0000000000f1'),
  'housekeeping', 'otro cambio de app_metadata no restaura el rol del alta');

update auth.users set raw_app_meta_data = raw_app_meta_data || '{"rol":"admin"}'
 where id = '00000000-0000-0000-0000-0000000000f1';
select is((select rol::text from public.perfiles where id = '00000000-0000-0000-0000-0000000000f1'),
  'housekeeping', 'cambiar un rol ya presente en app_metadata no toca el perfil');

select * from finish();
rollback;
