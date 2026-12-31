"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { obtenerPerfil } from "@/lib/auth/sesion";
import { mensajeDeError } from "@/lib/supabase/errores";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { EstadoFormulario } from "@/lib/validacion/acceso";
import { esquemaCausa, esquemaMoverTipo, esquemaTipoToalla } from "@/lib/validacion/catalogos";

type Supabase = Awaited<ReturnType<typeof crearClienteServidor>>;

/** Permiso → validación → RPC. La base vuelve a comprobar que sea admin. */
async function escribir<T extends z.ZodType>(
  esquema: T,
  formData: FormData,
  rpc: (supabase: Supabase, datos: z.output<T>) => PromiseLike<{ error: { code?: string; message: string } | null }>,
  exito: string,
): Promise<EstadoFormulario> {
  const crudo = Object.fromEntries(formData);
  const valores = {
    nombre: String(formData.get("nombre") ?? ""),
    requiere_habitacion: String(formData.get("requiere_habitacion") ?? ""),
  };

  const perfil = await obtenerPerfil();
  if (!perfil?.activo || perfil.rol !== "admin") return { error: "Solo el admin puede modificar los catálogos.", valores };

  const entrada = esquema.safeParse(crudo);
  if (!entrada.success) return { error: entrada.error.issues[0].message, valores };

  const { error } = await rpc(await crearClienteServidor(), entrada.data);
  if (error) return { error: mensajeDeError(error), valores };

  revalidatePath("/", "layout");
  return { exito };
}

export async function guardarTipoToalla(_previo: EstadoFormulario, formData: FormData) {
  return escribir(
    esquemaTipoToalla,
    formData,
    (supabase, d) => supabase.rpc("guardar_tipo_toalla", { p_id: d.id, p_nombre: d.nombre, p_activo: d.activo }),
    "Guardado.",
  );
}

export async function moverTipoToalla(_previo: EstadoFormulario, formData: FormData) {
  return escribir(
    esquemaMoverTipo,
    formData,
    (supabase, d) => supabase.rpc("mover_tipo_toalla", { p_id: d.id, p_direccion: d.direccion }),
    "Orden actualizado.",
  );
}

export async function guardarCausa(_previo: EstadoFormulario, formData: FormData) {
  return escribir(
    esquemaCausa,
    formData,
    (supabase, d) =>
      supabase.rpc("guardar_causa", {
        p_id: d.id,
        p_nombre: d.nombre,
        p_aplica_a: d.aplica_a,
        p_activo: d.activo,
        p_requiere_habitacion: d.requiere_habitacion,
      }),
    "Guardado.",
  );
}
