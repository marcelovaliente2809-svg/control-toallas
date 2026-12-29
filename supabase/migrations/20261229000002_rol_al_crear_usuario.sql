-- Corrige el alta de usuarios: Supabase Auth (admin createUser) inserta la fila en auth.users
-- sin el rol y lo agrega a raw_app_meta_data con un UPDATE en la misma transacción. El trigger
-- de insert no lo ve y todos los perfiles nacían 'housekeeping'.
--
-- Este trigger aplica el rol solo cuando aparece por primera vez. Después del alta manda
-- public.perfiles (actualizar_perfil): otros cambios de app_metadata no lo tocan.
--
-- No corrige perfiles ya creados: el admin pudo haberles cambiado el rol a propósito.

create function public.aplicar_rol_de_alta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.perfiles
     set rol = (new.raw_app_meta_data->>'rol')::public.rol
   where id = new.id;
  return new;
end;
$$;

revoke all on function public.aplicar_rol_de_alta() from public, anon, authenticated;

create trigger al_asignar_rol_aplicar_a_perfil
  after update of raw_app_meta_data on auth.users
  for each row
  when (
    nullif(old.raw_app_meta_data->>'rol', '') is null
    and nullif(new.raw_app_meta_data->>'rol', '') is not null
  )
  execute function public.aplicar_rol_de_alta();
