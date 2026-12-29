"use server";

import { revalidatePath } from "next/cache";
import { obtenerPerfil } from "@/lib/auth/sesion";
import { puedeRegistrar } from "@/lib/dominio/movimientos";
import { mensajeDeError } from "@/lib/supabase/errores";
import { crearClienteServidor } from "@/lib/supabase/server";
import { esquemaLote, type DatosLote } from "@/lib/validacion/movimientos";

export type ResultadoLote = { ok: true } | { ok: false; error: string };

export async function registrarLote(datos: DatosLote): Promise<ResultadoLote> {
  const entrada = esquemaLote.safeParse(datos);
  if (!entrada.success) return { ok: false, error: entrada.error.issues[0].message };
  const lote = entrada.data;

  const perfil = await obtenerPerfil();
  if (!perfil?.activo || !puedeRegistrar(perfil.rol, lote.tipo)) {
    return { ok: false, error: "No tienes permiso para registrar este movimiento." };
  }

  // La base vuelve a validar todo: rol, causa, fecha y saldo (registrar_lote).
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("registrar_lote", {
    p_tipo: lote.tipo,
    p_lineas: lote.lineas,
    p_fecha: lote.fecha,
    p_causa_id: lote.causa_id,
    p_origen: lote.origen,
    p_proveedor: lote.proveedor,
    p_documento_ref: lote.documento_ref,
    p_nota: lote.nota,
  });
  if (error) return { ok: false, error: mensajeDeError(error) };

  // Saldos y listas cambiaron: que no quede ninguna pantalla vieja en el navegador.
  revalidatePath("/", "layout");
  return { ok: true };
}
