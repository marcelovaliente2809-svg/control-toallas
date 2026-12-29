import { z } from "zod";

// Las variables NEXT_PUBLIC_* deben leerse con acceso literal (process.env.NEXT_PUBLIC_X)
// para que Next las incruste en el bundle del navegador.
const esquemaPublico = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ error: "NEXT_PUBLIC_SUPABASE_URL debe ser una URL (https://xxxx.supabase.co)" }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: "Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" })
    .min(20, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY parece incompleta"),
});

function leerEntornoPublico() {
  const resultado = esquemaPublico.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!resultado.success) {
    const detalle = resultado.error.issues.map((i) => `  - ${i.message}`).join("\n");
    throw new Error(
      `Configuración de Supabase incompleta. Revisa tu archivo .env.local (modelo: .env.example):\n${detalle}`,
    );
  }
  return resultado.data;
}

export const entornoPublico = leerEntornoPublico();
