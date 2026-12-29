import "server-only";
import { createClient } from "@supabase/supabase-js";
import { entornoPublico } from "@/lib/env";
import { entornoServidor } from "@/lib/env.server";

/**
 * Cliente con service_role: se salta RLS. Úsalo SOLO en el servidor y SOLO para
 * administrar usuarios (auth.admin.*). Quien lo llame debe haber comprobado antes
 * que el usuario en sesión es un admin activo.
 */
export function crearClienteAdmin() {
  return createClient(
    entornoPublico.NEXT_PUBLIC_SUPABASE_URL,
    entornoServidor().SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
