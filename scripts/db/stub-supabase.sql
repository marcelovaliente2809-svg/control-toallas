-- Lo mínimo de un proyecto Supabase para correr las migraciones en PGlite (sin Docker):
-- roles de la API, esquema auth y los privilegios por defecto que Supabase concede.
-- SOLO para pruebas locales. No va en supabase/tests (ahí se ejecutaría como prueba).

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (
  id                 uuid primary key,
  email              text,
  raw_app_meta_data  jsonb,
  raw_user_meta_data jsonb,
  created_at         timestamptz not null default now()
);

create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Supabase concede todo por defecto a los roles de la API; las migraciones lo revocan.
-- Sin esto, las pruebas de "no puede editar" pasarían aunque faltara el revoke.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- pgTAP vive en su propio esquema, como en Supabase.
create schema extensions;
create extension pgtap with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;
