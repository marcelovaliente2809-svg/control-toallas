import "server-only";
import { z } from "zod";

// La service_role (o "secret key") da acceso total y se salta RLS.
// Solo existe en el servidor: jamás lleva el prefijo NEXT_PUBLIC_.
const esquemaServidor = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z
    .string({ error: "Falta SUPABASE_SERVICE_ROLE_KEY en .env.local" })
    .min(20, "SUPABASE_SERVICE_ROLE_KEY parece incompleta"),
});

let cache: z.infer<typeof esquemaServidor> | undefined;

export function entornoServidor() {
  if (!cache) {
    const resultado = esquemaServidor.safeParse({
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    });
    if (!resultado.success) {
      const detalle = resultado.error.issues.map((i) => `  - ${i.message}`).join("\n");
      throw new Error(`Configuración del servidor incompleta. Revisa .env.local:\n${detalle}`);
    }
    cache = resultado.data;
  }
  return cache;
}
