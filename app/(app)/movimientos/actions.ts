"use server";

import { revalidatePath } from "next/cache";
import { obtenerPerfil } from "@/lib/auth/sesion";
import { mensajeDeError } from "@/lib/supabase/errores";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { EstadoFormulario } from "@/lib/validacion/acceso";
import { esquemaReversion } from "@/lib/validacion/movimientos";

export async function revertirMovimiento(_previo: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const motivoEscrito = String(formData.get("motivo") ?? "");
  const valores = { motivo: motivoEscrito };

  const perfil = await obtenerPerfil();
  if (!perfil?.activo || perfil.rol !== "admin") return { error: "Solo el admin puede revertir movimientos." };

  const entrada = esquemaReversion.safeParse({ id: formData.get("id"), motivo: formData.get("motivo") });
  if (!entrada.success) return { error: entrada.error.issues[0].message, valores };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("revertir_movimiento", {
    p_id: entrada.data.id,
    p_motivo: entrada.data.motivo,
  });
  if (error) return { error: mensajeDeError(error), valores };

  revalidatePath("/", "layout");
  return { exito: "Movimiento revertido." };
}
