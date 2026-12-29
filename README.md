# Control de toallas

Inventario de toallas de un hotel (compras + housekeeping). Plan completo en [`PLAN.md`](PLAN.md); reglas del proyecto en [`CLAUDE.md`](CLAUDE.md).

**Estado: fase base.** Proyecto Next.js, conexión a Supabase, migraciones del modelo de datos con RLS e inmutabilidad, login por roles y alta de usuarios por el admin. Falta: pantallas de movimientos, conteos, reportes, catálogos y recuperación de contraseña.

## Puesta en marcha

### 1. Proyecto en Supabase
1. Crea una cuenta en <https://supabase.com> y un proyecto (**New project**). Guarda la *Database password* en un gestor de contraseñas.
2. **Authentication → Sign In / Providers** → deja *Email* activo y **apaga "Allow new users to sign up"**. Así nadie puede registrarse solo.
3. Sin ese ajuste la app igual está protegida (los perfiles nuevos nacen sin privilegios), pero apágalo.

### 2. Variables de entorno
Copia `.env.example` a `.env.local` y rellénalo desde **Project Settings → API Keys** (la URL está en **Settings → Data API**):

| Variable | Qué es |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL (`https://xxxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`) o la `anon` legacy. Pública por diseño. |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key (`sb_secret_…`) o la `service_role` legacy. **Secreta**: se salta RLS. |

`.env.local` está en `.gitignore`. La clave secreta nunca lleva el prefijo `NEXT_PUBLIC_`.

### 3. Migraciones
```bash
npx supabase login
npx supabase link --project-ref TU_REF      # el REF es lo que va antes de .supabase.co
npx supabase db push
npm run db:types                            # genera lib/supabase/database.types.ts
```
Alternativa sin CLI: pega en **SQL Editor** los 6 archivos de `supabase/migrations/`, en orden.

### 4. Primer administrador
1. **Authentication → Users → Add user → Create new user**, con *Auto Confirm User* marcado.
2. En **SQL Editor**:
   ```sql
   update public.perfiles
      set rol = 'admin', nombre = 'Tu nombre'
    where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');
   ```
   Los usuarios nuevos nacen como `housekeeping` (mínimo privilegio): por eso el primer admin se promueve a mano.

### 5. Arrancar
```bash
npm install
npm run dev     # http://localhost:3000
```
Inicia sesión con el admin y crea el resto de usuarios en **Usuarios**.

## Comandos
`npm run dev` · `build` · `lint` · `typecheck` · `test` · `db:push` · `db:types`

## Seguridad en la base (resumen)
- Los movimientos son de solo inserción: sin privilegios de `INSERT/UPDATE/DELETE` para la API, políticas RLS que los niegan y triggers que bloquean `UPDATE/DELETE/TRUNCATE` incluso a `service_role`.
- Los movimientos se crean con `registrar_lote()` y se corrigen con `revertir_movimiento()` (solo admin).
- Housekeeping no ve costos: `costo_unitario` solo sale por `v_movimientos`, que lo oculta según el rol.
- Un usuario desactivado (`perfiles.activo = false`) no ve ni escribe nada.
