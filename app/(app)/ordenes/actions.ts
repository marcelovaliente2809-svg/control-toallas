"use server";

import { revalidatePath } from "next/cache";
import { obtenerPerfil } from "@/lib/auth/sesion";
import { puedeCerrar, puedeCrearOrden, puedeRecibir, puedeRevisar } from "@/lib/dominio/ordenes";
import type { Rol } from "@/lib/dominio/roles";
import { mensajeDeError } from "@/lib/supabase/errores";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { EstadoFormulario } from "@/lib/validacion/acceso";
import {
  esquemaCierre,
  esquemaOrden,
  esquemaRecepcion,
  esquemaRevision,
  type DatosOrden,
  type DatosRecepcion,
  type DatosRevision,
} from "@/lib/validacion/ordenes";

export type ResultadoAccion = { ok: true } | { ok: false; error: string };
export type ResultadoOrden = { ok: true; id: string } | { ok: false; error: string };

const SIN_PERMISO = "No tienes permiso para hacer esto.";

async function autorizado(puede: (rol: Rol) => boolean): Promise<boolean> {
  const perfil = await obtenerPerfil();
  return Boolean(perfil?.activo && puede(perfil.rol));
}

// La base vuelve a validar todo en cada función: rol, cantidades, fechas y pendiente.

export async function crearOrden(datos: DatosOrden): Promise<ResultadoOrden> {
  const entrada = esquemaOrden.safeParse(datos);
  if (!entrada.success) return { ok: false, error: entrada.error.issues[0].message };
  if (!(await autorizado(puedeCrearOrden))) return { ok: false, error: SIN_PERMISO };

  const orden = entrada.data;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("crear_orden_compra", {
    p_lineas: orden.lineas,
    p_fecha_pedido: orden.fecha_pedido,
    p_proveedor: orden.proveedor,
    p_documento_ref: orden.documento_ref,
    p_nota: orden.nota,
  });
  if (error) return { ok: false, error: mensajeDeError(error) };

  revalidatePath("/", "layout");
  return { ok: true, id: data };
}

export async function registrarRecepcion(datos: DatosRecepcion): Promise<ResultadoAccion> {
  const entrada = esquemaRecepcion.safeParse(datos);
  if (!entrada.success) return { ok: false, error: entrada.error.issues[0].message };
  if (!(await autorizado(puedeRecibir))) return { ok: false, error: SIN_PERMISO };

  const recepcion = entrada.data;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("registrar_recepcion", {
    p_orden_id: recepcion.orden_id,
    p_lineas: recepcion.lineas,
    p_fecha: recepcion.fecha,
    p_documento_ref: recepcion.documento_ref,
    p_nota: recepcion.nota,
  });
  if (error) return { ok: false, error: mensajeDeError(error) };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function revisarRecepcion(datos: DatosRevision): Promise<ResultadoAccion> {
  const entrada = esquemaRevision.safeParse(datos);
  if (!entrada.success) return { ok: false, error: entrada.error.issues[0].message };
  if (!(await autorizado(puedeRevisar))) return { ok: false, error: SIN_PERMISO };

  const revision = entrada.data;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("revisar_recepcion", {
    p_recepcion_id: revision.recepcion_id,
    p_resultado: revision.resultado,
    p_nota: revision.nota,
    p_costos: revision.costos.length ? revision.costos : undefined,
    p_motivo_costo: revision.motivo_costo,
  });
  if (error) return { ok: false, error: mensajeDeError(error) };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function cerrarPendiente(_previo: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const valores = {
    tipo_toalla_id: String(formData.get("tipo_toalla_id") ?? ""),
    motivo: String(formData.get("motivo") ?? ""),
  };
  if (!(await autorizado(puedeCerrar))) return { error: SIN_PERMISO };

  const entrada = esquemaCierre.safeParse({ orden_id: formData.get("orden_id"), ...valores });
  if (!entrada.success) return { error: entrada.error.issues[0].message, valores };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("cerrar_pendiente", {
    p_orden_id: entrada.data.orden_id,
    p_motivo: entrada.data.motivo,
    p_tipo_toalla_id: entrada.data.tipo_toalla_id,
  });
  if (error) return { error: mensajeDeError(error), valores };

  revalidatePath("/", "layout");
  return { exito: `Se cerraron ${data} toallas pendientes.` };
}
