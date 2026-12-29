-- Datos de referencia iniciales (§1 y §2.2). Van en una migración (y no en seed.sql)
-- porque `supabase db push` contra un proyecto en la nube no ejecuta el seed.
-- Son idempotentes. El admin los puede ajustar después desde /admin/catalogos.

insert into public.tipos_toalla (nombre, orden) values
  ('Toalla de baño',     1),
  ('Toalla de mano',     2),
  ('Toalla de piso',     3),
  ('Toalla de piscina',  4)
on conflict (nombre) do nothing;

insert into public.causas (nombre, aplica_a) values
  ('Desgaste',                'baja'),
  ('Mancha irrecuperable',    'baja'),
  ('Rotura',                  'baja'),
  ('Huésped se la llevó',     'perdida'),
  ('Extravío en lavandería',  'perdida'),
  ('Extravío interno',        'perdida'),
  ('Causa desconocida',       'perdida')
on conflict (nombre, aplica_a) do nothing;
