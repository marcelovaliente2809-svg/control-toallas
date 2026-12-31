# CLAUDE.md

Web de inventario de toallas para un hotel (compras + housekeeping). El plan completo está en `PLAN.md`: léelo antes de cambiar el modelo de datos o los permisos.

## Stack
- Next.js (App Router) + TypeScript estricto
- Tailwind CSS
- Supabase: Postgres, Auth y RLS (`@supabase/ssr`)
- Zod para validar, `exceljs` para exportar, Vitest y Playwright para tests, pgTAP para la base de datos

## Comandos
```bash
npm run dev            # servidor local
npm run build          # build de producción
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm test               # Vitest
npm run e2e            # Playwright
npx supabase start     # Supabase local (requiere Docker)
npx supabase db reset  # recrea la DB local con migraciones y seed
npx supabase test db   # tests pgTAP
npx supabase gen types typescript --local > lib/supabase/database.types.ts
```

## Reglas del dominio (no negociables)
- **El saldo nunca se guarda ni se edita.** Siempre se calcula desde `movimientos` (vista `v_saldos` o `saldo_al`).
- **Los movimientos son append-only.** Nada de `UPDATE` ni `DELETE`. Un error se corrige con `revertir_movimiento`.
- Los ajustes solo se crean al aprobar un conteo (admin). Las bajas y pérdidas siempre llevan causa.
- `perdidas_historicas` es solo informativo: nunca entra en un saldo.
- Un movimiento no puede dejar una ubicación en saldo negativo.
- Una orden de compra nunca suma al saldo. A bodega solo entra lo recibido (`registrar_recepcion`), nunca más de lo pendiente.
- Un costo no se edita: la corrección es un registro nuevo, con motivo, dentro de una revisión de la recepción.
- Las reglas se hacen cumplir **en la base de datos** (RLS, CHECK, triggers y RPC). La UI solo las refleja.

## Convenciones
- Zona horaria `America/Panama` y moneda USD con formato `es-PA`. Los cortes de mes y de día se calculan en esa zona, nunca en UTC ni con la hora del navegador.
- La interfaz está en español. Los nombres del dominio en la DB y en el código también van en español (`movimientos`, `tipo_toalla_id`).
- Diseño mobile-first: probar a 375px de ancho, con áreas táctiles de al menos 44px.
- Escrituras: Server Action → validación Zod → RPC de Supabase. No se escribe directo en las tablas desde el cliente.
- La `service_role` key solo se usa en el servidor y nunca se expone con el prefijo `NEXT_PUBLIC_`.
- Cada cambio de esquema va en una migración nueva en `supabase/migrations/`. No se editan migraciones ya aplicadas. Después, se regeneran los tipos.
- Si cambias una regla de §2.4 o de la matriz de permisos de `PLAN.md`, agrega o actualiza su test pgTAP.
