import { z } from "zod";
import { ROLES } from "@/lib/dominio/roles";

// Debe coincidir con `minimum_password_length` de supabase/config.jsonc
// y con "Minimum password length" en el panel de Supabase.
export const LARGO_MINIMO_CLAVE = 10;
// bcrypt (que usa Supabase Auth) ignora lo que pase de 72 bytes.
export const LARGO_MAXIMO_CLAVE = 72;

const correo = z
  .string({ error: "Ingresa el correo" })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "El correo no es válido" }));

export const esquemaLogin = z.object({
  email: correo,
  password: z.string({ error: "Ingresa tu contraseña" }).min(1, "Ingresa tu contraseña"),
});

export const esquemaNuevoUsuario = z.object({
  nombre: z
    .string({ error: "Ingresa el nombre" })
    .trim()
    .min(2, "El nombre es muy corto")
    .max(80, "El nombre es muy largo"),
  email: correo,
  password: z
    .string({ error: "Ingresa una contraseña temporal" })
    .min(LARGO_MINIMO_CLAVE, `Mínimo ${LARGO_MINIMO_CLAVE} caracteres`)
    .max(LARGO_MAXIMO_CLAVE, `Máximo ${LARGO_MAXIMO_CLAVE} caracteres`),
  rol: z.enum(ROLES, { error: "Elige un rol" }),
});

export const esquemaActualizarUsuario = z.object({
  id: z.uuid({ error: "Usuario inválido" }),
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(80, "El nombre es muy largo"),
  rol: z.enum(ROLES, { error: "Elige un rol" }),
  // Un checkbox sin marcar no se envía en el formulario.
  activo: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export type EstadoFormulario = {
  error?: string;
  exito?: string;
  /** Mensajes por campo, para mostrarlos junto al input. */
  campos?: Record<string, string>;
  /** Valores a repopular en el formulario tras un error (nunca la contraseña). */
  valores?: Record<string, string>;
};

/** Convierte los issues de Zod en { campo: primerMensaje }. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? "");
    if (campo && !(campo in salida)) salida[campo] = issue.message;
  }
  return salida;
}
