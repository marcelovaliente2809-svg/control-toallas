import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { entornoPublico } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/** Cliente de Supabase con la sesión del usuario (cookies). Respeta RLS. */
export async function crearClienteServidor() {
  // getClaims() de Supabase usa Date.now(): solo puede correr durante una petición real.
  await connection();
  const almacen = await cookies();

  return createServerClient<Database>(
    entornoPublico.NEXT_PUBLIC_SUPABASE_URL,
    entornoPublico.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return almacen.getAll();
        },
        setAll(lista) {
          try {
            lista.forEach(({ name, value, options }) => almacen.set(name, value, options));
          } catch {
            // Llamado desde un Server Component (solo lectura de cookies).
            // No pasa nada: el proxy ya refresca la sesión en cada request.
          }
        },
      },
    },
  );
}
