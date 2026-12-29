import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { esRol, type Rol } from "@/lib/dominio/roles";

export type Perfil = {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
};

/**
 * Perfil del usuario en sesión, leído de la base (tabla perfiles, vía RLS).
 * El rol NUNCA se toma del cliente ni de metadatos del JWT.
 * Devuelve null si no hay sesión o si no tiene perfil.
 */
export const obtenerPerfil = cache(async (): Promise<Perfil | null> => {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const { data: fila, error } = await supabase
    .from("perfiles")
    .select("id, nombre, rol, activo")
    .eq("id", claims.sub)
    .maybeSingle();

  if (error || !fila || !esRol(fila.rol)) return null;

  return {
    id: fila.id as string,
    email: typeof claims.email === "string" ? claims.email : "",
    nombre: fila.nombre as string,
    rol: fila.rol,
    activo: Boolean(fila.activo),
  };
});

/** Exige sesión y usuario activo. Si no, redirige. */
export async function requerirPerfil(): Promise<Perfil> {
  const perfil = await obtenerPerfil();
  if (!perfil) redirect("/login");
  if (!perfil.activo) redirect("/acceso-denegado");
  return perfil;
}

/** Exige sesión, usuario activo y uno de los roles indicados. */
export async function requerirRol(...roles: Rol[]): Promise<Perfil> {
  const perfil = await requerirPerfil();
  if (!roles.includes(perfil.rol)) redirect("/");
  return perfil;
}
