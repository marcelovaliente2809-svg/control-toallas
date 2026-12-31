import "server-only";
import type { TipoMovimiento, Ubicacion } from "@/lib/dominio/movimientos";
import type { FilaSaldo, TipoToalla } from "@/lib/dominio/saldos";
import { inicioDelDia, sumarDias } from "@/lib/dominio/fechas";
import type { Filtros } from "@/lib/validacion/movimientos";
import { crearClienteServidor } from "@/lib/supabase/server";

// Lecturas con la sesión del usuario: RLS decide qué se ve. Si una consulta falla
// se lanza el error (lo atrapa app/(app)/error.tsx) en vez de mostrar ceros.

export type Causa = { id: string; nombre: string; aplica_a: "baja" | "perdida"; activo: boolean; requiere_habitacion: boolean };

export type Movimiento = {
  id: string;
  creado_en: string;
  lote_id: string;
  tipo: TipoMovimiento;
  tipo_toalla_id: string;
  cantidad: number;
  origen: Ubicacion | null;
  destino: Ubicacion | null;
  causa_id: string | null;
  /** Solo en bajas y pérdidas cuya causa la requiere. */
  habitacion: string | null;
  /** El original. v_movimientos lo devuelve en null a housekeeping. */
  costo_unitario: number | null;
  /** El que vale para montos: el facturado si se corrigió. null a housekeeping. */
  costo_vigente: number | null;
  /** Solo en compras recibidas contra una orden. */
  recepcion_id: string | null;
  proveedor: string | null;
  documento_ref: string | null;
  nota: string | null;
  fecha_movimiento: string;
  revierte_id: string | null;
  revertido_por_id: string | null;
  creado_por: string;
};

export function exigir<T>(respuesta: { data: T | null; error: { message: string } | null }): T {
  if (respuesta.error || respuesta.data === null) {
    throw new Error(`No se pudo leer de la base: ${respuesta.error?.message ?? "sin datos"}`);
  }
  return respuesta.data;
}

export async function leerTipos(): Promise<TipoToalla[]> {
  const supabase = await crearClienteServidor();
  return exigir(await supabase.from("tipos_toalla").select("id, nombre, orden, activo").order("orden").order("nombre"));
}

export async function leerCausas(): Promise<Causa[]> {
  const supabase = await crearClienteServidor();
  const filas = exigir(await supabase.from("causas").select("id, nombre, aplica_a, activo, requiere_habitacion").order("nombre"));
  return filas as Causa[];
}

export async function leerSaldos(): Promise<FilaSaldo[]> {
  const supabase = await crearClienteServidor();
  const filas = exigir(await supabase.from("v_saldos").select("tipo_toalla_id, ubicacion, cantidad"));
  return filas as FilaSaldo[];
}

/** Costo promedio por tipo. La base responde null a quien no puede ver costos. */
export async function leerCostosPromedio(ids: string[]): Promise<Map<string, number | null>> {
  const supabase = await crearClienteServidor();
  const pares = await Promise.all(
    ids.map(async (id) => {
      const { data, error } = await supabase.rpc("costo_promedio", { p_tipo_toalla_id: id });
      if (error) throw new Error(`No se pudo calcular el costo: ${error.message}`);
      return [id, data === null ? null : Number(data)] as const;
    }),
  );
  return new Map(pares);
}

/** fecha_corte del último conteo aprobado: antes de ella no se registra nada. */
export async function leerUltimoCorte(): Promise<string | null> {
  const supabase = await crearClienteServidor();
  const filas = exigir(
    await supabase.from("conteos").select("fecha_corte").eq("estado", "aprobado").order("fecha_corte", { ascending: false }).limit(1),
  );
  return filas[0]?.fecha_corte ?? null;
}

export async function leerUsuarios(): Promise<{ id: string; nombre: string }[]> {
  const supabase = await crearClienteServidor();
  return exigir(await supabase.from("perfiles").select("id, nombre").order("nombre"));
}

export const MOVIMIENTOS_POR_PAGINA = 30;

export const COLUMNAS_MOVIMIENTO =
  "id, creado_en, lote_id, tipo, tipo_toalla_id, cantidad, origen, destino, causa_id, habitacion, costo_unitario, costo_vigente, recepcion_id, proveedor, documento_ref, nota, fecha_movimiento, revierte_id, revertido_por_id, creado_por";

export async function leerMovimientos(filtros: Filtros) {
  const supabase = await crearClienteServidor();
  let consulta = supabase.from("v_movimientos").select(COLUMNAS_MOVIMIENTO);
  if (filtros.desde) consulta = consulta.gte("fecha_movimiento", inicioDelDia(filtros.desde));
  if (filtros.hasta) consulta = consulta.lt("fecha_movimiento", inicioDelDia(sumarDias(filtros.hasta, 1)));
  if (filtros.tipo) consulta = consulta.eq("tipo", filtros.tipo);
  if (filtros.toalla) consulta = consulta.eq("tipo_toalla_id", filtros.toalla);
  if (filtros.usuario) consulta = consulta.eq("creado_por", filtros.usuario);

  // Se pide una fila de más para saber si hay otra página.
  const desde = (filtros.pagina - 1) * MOVIMIENTOS_POR_PAGINA;
  const filas = exigir(
    await consulta
      .order("fecha_movimiento", { ascending: false })
      .order("creado_en", { ascending: false })
      .order("id")
      .range(desde, desde + MOVIMIENTOS_POR_PAGINA),
  ) as Movimiento[];

  return {
    movimientos: filas.slice(0, MOVIMIENTOS_POR_PAGINA),
    hayMas: filas.length > MOVIMIENTOS_POR_PAGINA,
  };
}

export async function leerMovimiento(id: string): Promise<Movimiento | null> {
  const supabase = await crearClienteServidor();
  const filas = exigir(await supabase.from("v_movimientos").select(COLUMNAS_MOVIMIENTO).eq("id", id)) as Movimiento[];
  return filas[0] ?? null;
}

export async function leerLote(loteId: string): Promise<Movimiento[]> {
  const supabase = await crearClienteServidor();
  return exigir(await supabase.from("v_movimientos").select(COLUMNAS_MOVIMIENTO).eq("lote_id", loteId)) as Movimiento[];
}
