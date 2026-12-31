---
name: revisar-inventario
description: Revisión del inventario de toallas. Usar después de cambiar movimientos, órdenes, conteos, permisos, reportes o pantallas (incluye migraciones, RLS, RPC, Server Actions y exportaciones). Corre tests, typecheck, lint y build, verifica las reglas del dominio y reporta solo lo que falle, con archivo y línea.
---

# Revisar inventario

Solo se revisa y se reporta. No corrijas nada salvo que te lo pidan.

## Límites

- **No apliques nada en Supabase.** Prohibido `db:push`, `supabase db push`, `db reset` (sobre todo con `--remote`), `migration up`, `migration repair`, `db:link` y cualquier SQL de escritura contra un proyecto remoto. El proyecto está enlazado a uno remoto.
- **No hagas commit**, ni `git add`, `stash`, `checkout` o `restore`.
- No imprimas el contenido de `.env.local` ni de `.env.produccion`.

## Alcance

Parte de lo que cambió: `git status --porcelain` y `git diff HEAD`. Los archivos nuevos sin seguimiento no salen en el diff: léelos aparte. Si el árbol está limpio, revisa el último commit (`git show HEAD`). Las reglas de los pasos 2 y 3 se verifican sobre el estado actual, no solo sobre el diff. Las reglas están en `CLAUDE.md` y en `PLAN.md` §2.4 y §3.

## 1. Comandos

Ejecuta los cinco, aunque alguno falle:

```bash
npm run test:db
npm test
npm run typecheck
npm run lint
npm run build
```

`test:db` usa PGlite con un stub mínimo de `auth`: no reemplaza a `supabase test db`. Si cambiaste una regla de `PLAN.md` §2.4 o de la matriz de §3 sin agregar o actualizar su test en `supabase/tests/`, es una falla.

## 2. El saldo solo sale de movimientos, y no se editan ni borran

- Ninguna tabla, columna o caché guarda un saldo como fuente de verdad. El saldo sale de `v_saldos` o `saldo_al`. La única excepción es la foto `saldo_sistema` de un conteo, que no alimenta ningún saldo.
- Ni `perdidas_historicas` ni las órdenes de compra entran en un saldo.
- `movimientos` conserva los triggers que bloquean `UPDATE`, `DELETE` y `TRUNCATE`. Ninguna migración los quita o desactiva, ni concede `insert`, `update` o `delete` a `anon` o `authenticated`, ni crea una política que lo permita.
- Ninguna función `SECURITY DEFINER` nueva o cambiada modifica o borra movimientos, ni permite dejar un saldo negativo.
- En `app/`, `lib/` y `components/` no hay `.update(`, `.delete(`, `.upsert(` ni `.insert(` sobre tablas del dominio. Las escrituras van por Server Action → Zod → RPC.
- Los ajustes solo salen de aprobar un conteo (admin). Bajas y pérdidas llevan causa.

## 3. Housekeeping no recibe ningún costo

Ocultarlo en la UI no basta: el dato no debe salir del servidor ni de la base.

- **Base:** cada vista, función o columna con costos o montos devuelve `null` o niega el acceso a housekeeping, también si la consulta directo con su sesión por la API de Supabase. Revisa `grant` y `revoke` (columnas incluidas), RLS, `security_invoker` en las vistas y las funciones ejecutables por `authenticated`. Las vistas internas (`_...`) no se conceden.
- **HTML:** ningún costo llega en props de Client Components, payload RSC, campos ocultos, atributos ni mensajes de error.
- **API y exportaciones:** cada route handler, Server Action y Excel valida el rol en el servidor. Si aún no existen, no hay nada que revisar.
- **`service_role`:** `lib/supabase/admin.ts` se salta RLS. Ninguna lectura con costos puede pasar por ahí.

## 4. Migraciones aplicadas sin tocar

```bash
git status --porcelain -- supabase/migrations
git log --diff-filter=MDR --name-status --format="%h %s" -- supabase/migrations
npx supabase migration list --remote   # solo lectura
```

Una migración modificada, borrada o renombrada que ya esté aplicada es una falla. Las nuevas están bien. Si `migration list` no puede conectarse, reporta que no se pudo confirmar cuáles están aplicadas. Si el esquema cambió y `lib/supabase/database.types.ts` no refleja el cambio, repórtalo (no regeneres los tipos: salen del proyecto enlazado).

## 5. Pantallas cambiadas

Incluye las afectadas por un cambio en `components/`, `app/globals.css` o un layout. Si no hay ninguna, salta el paso.

- Levanta `npm run dev` y abre cada pantalla a **375 px** y **1440 px**, en claro y en oscuro si hay estilos `dark:` (comprueba en `app/globals.css` cómo se activa). Al terminar, detén solo el servidor que tú levantaste.
- Busca: desplazamiento horizontal, contenido cortado o tapado por la barra de navegación, áreas táctiles de menos de 44 px, contraste ilegible, textos que no estén en español, montos sin formato `es-PA` y fechas fuera de `America/Panama`.
- Revisa con el rol housekeeping las pantallas que muestran órdenes, movimientos o reportes, incluida la respuesta del servidor (paso 3).
- `dev` puede apuntar a datos reales: **no envíes formularios ni confirmes operaciones**.
- No escribas contraseñas. Si hace falta iniciar sesión, pide al usuario que lo haga.

## 6. Reporte

Solo lo que falla, lo más grave primero, sin listar lo que pasó:

```
- `ruta/archivo.ts:42`: qué falla, qué regla rompe y cómo se reproduce.
```

Para un comando, da el archivo y la línea del primer error de cada causa. Lo que no pudiste verificar (sin sesión, sin navegador, ancho o modo oscuro no emulable, sin conexión) va aparte, bajo **Sin verificar**: nunca cuenta como aprobado. Si todo pasa y nada quedó pendiente, responde solo: `Sin fallas.`
