import "server-only";
import { COLUMNAS_MOVIMIENTO, exigir, type Movimiento } from "@/lib/datos/consultas";
import type { EstadoOrden, FiltroOrden, ResultadoRevision } from "@/lib/dominio/ordenes";
import { crearClienteServidor } from "@/lib/supabase/server";

// Lecturas de órdenes con la sesión del usuario. Las vistas devuelven los costos en
// null a housekeeping, y la base no le entrega las correcciones de costo.

export type Orden = {
  id: string;
  numero: number;
  creado_en: string;
  fecha_pedido: string;
  proveedor: string | null;
  documento_ref: string | null;
  nota: string | null;
  creado_por: string;
  pedida: number;
  recibida: number;
  cerrada: number;
  pendiente: number;
  estado: EstadoOrden;
  por_revisar: number;
  monto: number | null;
};

export type LineaOrden = {
  orden_id: string;
  tipo_toalla_id: string;
  cantidad: number;
  recibida: number;
  cerrada: number;
  pendiente: number;
  costo_unitario: number | null;
};

export type Recepcion = {
  id: string;
  creado_en: string;
  orden_id: string;
  orden_numero: number;
  proveedor: string | null;
  fecha_recepcion: string;
  documento_ref: string | null;
  nota: string | null;
  creado_por: string;
  revertida: boolean;
  resultado: ResultadoRevision | null;
  revision_nota: string | null;
  revisado_por: string | null;
  revisado_en: string | null;
};

export type Cierre = {
  id: string;
  creado_en: string;
  tipo_toalla_id: string;
  cantidad: number;
  motivo: string;
  creado_por: string;
};

export type CorreccionDeCosto = { revision_id: string; tipo_toalla_id: string; costo_unitario: number; motivo: string };

export type Revision = {
  id: string;
  creado_en: string;
  resultado: ResultadoRevision;
  nota: string | null;
  creado_por: string;
  costos: CorreccionDeCosto[];
};

export const ORDENES_POR_LISTA = 100;
const ABIERTAS: EstadoOrden[] = ["en_pedido", "parcial"];

export async function leerOrdenes(ver: FiltroOrden) {
  const supabase = await crearClienteServidor();
  let consulta = supabase.from("v_ordenes").select("*");
  if (ver === "abiertas") consulta = consulta.in("estado", ABIERTAS);
  if (ver === "revisar") consulta = consulta.gt("por_revisar", 0);
  // Se pide una de más para saber si la lista quedó cortada.
  const filas = exigir(await consulta.order("numero", { ascending: false }).limit(ORDENES_POR_LISTA + 1)) as Orden[];
  return { ordenes: filas.slice(0, ORDENES_POR_LISTA), hayMas: filas.length > ORDENES_POR_LISTA };
}

export async function leerOrden(id: string): Promise<Orden | null> {
  const supabase = await crearClienteServidor();
  const filas = exigir(await supabase.from("v_ordenes").select("*").eq("id", id)) as Orden[];
  return filas[0] ?? null;
}

export async function leerLineasOrden(ordenId: string): Promise<LineaOrden[]> {
  const supabase = await crearClienteServidor();
  return exigir(await supabase.from("v_orden_lineas").select("*").eq("orden_id", ordenId)) as LineaOrden[];
}

export async function leerRecepciones(ordenId: string): Promise<Recepcion[]> {
  const supabase = await crearClienteServidor();
  return exigir(
    await supabase.from("v_recepciones").select("*").eq("orden_id", ordenId).order("fecha_recepcion").order("creado_en"),
  ) as Recepcion[];
}

export async function leerRecepcion(id: string): Promise<Recepcion | null> {
  const supabase = await crearClienteServidor();
  const filas = exigir(await supabase.from("v_recepciones").select("*").eq("id", id)) as Recepcion[];
  return filas[0] ?? null;
}

/** Los movimientos con que entró cada recepción (sin las reversiones). */
export async function leerIngresos(recepcionIds: string[]): Promise<Movimiento[]> {
  if (recepcionIds.length === 0) return [];
  const supabase = await crearClienteServidor();
  return exigir(
    await supabase.from("v_movimientos").select(COLUMNAS_MOVIMIENTO).in("recepcion_id", recepcionIds).is("revierte_id", null),
  ) as Movimiento[];
}

export async function leerCierres(ordenId: string): Promise<Cierre[]> {
  const supabase = await crearClienteServidor();
  return exigir(
    await supabase
      .from("orden_cierres")
      .select("id, creado_en, tipo_toalla_id, cantidad, motivo, creado_por")
      .eq("orden_id", ordenId)
      .order("creado_en"),
  );
}

/** Historial de una recepción, de la más nueva a la más vieja. */
export async function leerRevisiones(recepcionId: string): Promise<Revision[]> {
  const supabase = await crearClienteServidor();
  const revisiones = exigir(
    await supabase
      .from("recepcion_revisiones")
      .select("id, creado_en, resultado, nota, creado_por")
      .eq("recepcion_id", recepcionId)
      .order("secuencia", { ascending: false }),
  );
  if (revisiones.length === 0) return [];
  const costos = exigir(
    await supabase
      .from("revision_costos")
      .select("revision_id, tipo_toalla_id, costo_unitario, motivo")
      .in("revision_id", revisiones.map((r) => r.id)),
  );
  return revisiones.map((r) => ({ ...r, costos: costos.filter((c) => c.revision_id === r.id) }));
}

/** Pendiente de llegar por tipo de toalla. No forma parte del saldo. */
export async function leerEnPedido(): Promise<Map<string, number>> {
  const supabase = await crearClienteServidor();
  const filas = exigir(await supabase.from("v_en_pedido").select("tipo_toalla_id, cantidad"));
  return new Map(filas.map((f) => [f.tipo_toalla_id as string, f.cantidad as number]));
}

export async function contarOrdenesPorRecibir(): Promise<number> {
  const supabase = await crearClienteServidor();
  const { count, error } = await supabase.from("v_ordenes").select("id", { count: "exact", head: true }).in("estado", ABIERTAS);
  if (error) throw new Error(`No se pudo leer de la base: ${error.message}`);
  return count ?? 0;
}

export async function contarRecepcionesPorRevisar(): Promise<number> {
  const supabase = await crearClienteServidor();
  const { count, error } = await supabase
    .from("v_recepciones")
    .select("id", { count: "exact", head: true })
    .is("resultado", null)
    .eq("revertida", false);
  if (error) throw new Error(`No se pudo leer de la base: ${error.message}`);
  return count ?? 0;
}
