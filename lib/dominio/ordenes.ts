// Órdenes de compra y recepción (PLAN.md §5.5). Espejo de las reglas de la base para
// pintar la UI: la autoridad son las funciones RPC. Pedir no mueve inventario.

import type { Rol } from "@/lib/dominio/roles";
import { monto } from "@/lib/dominio/saldos";

export const ESTADOS_ORDEN = ["en_pedido", "parcial", "recibida", "cerrada", "cancelada"] as const;
export type EstadoOrden = (typeof ESTADOS_ORDEN)[number];

export const ETIQUETA_ESTADO: Record<EstadoOrden, string> = {
  en_pedido: "En pedido",
  parcial: "Parcial",
  recibida: "Recibida",
  cerrada: "Cerrada",
  cancelada: "Cancelada",
};

export const RESULTADOS_REVISION = ["conforme", "con_novedad"] as const;
export type ResultadoRevision = (typeof RESULTADOS_REVISION)[number];

export const ETIQUETA_RESULTADO: Record<ResultadoRevision, string> = {
  conforme: "Conforme",
  con_novedad: "Con novedad",
};

/** Aviso bajo las notas que ve todo el mundo. */
export const AVISO_NOTA = "Housekeeping lee esta nota: no escribas precios.";

/** 12 -> "OC-0012" */
export function numeroOrden(numero: number): string {
  return `OC-${String(numero).padStart(4, "0")}`;
}

/** Con algo todavía por llegar. */
export function estaAbierta(estado: EstadoOrden): boolean {
  return estado === "en_pedido" || estado === "parcial";
}

export function puedeCrearOrden(rol: Rol): boolean {
  return rol === "compras" || rol === "admin";
}

/** Compras no recibe: cuenta quien tiene las toallas delante. */
export function puedeRecibir(rol: Rol): boolean {
  return rol === "housekeeping" || rol === "admin";
}

export function puedeRevisar(rol: Rol): boolean {
  return rol === "compras" || rol === "admin";
}

export function puedeCerrar(rol: Rol): boolean {
  return rol === "compras" || rol === "admin";
}

export const FILTROS_ORDEN = ["abiertas", "revisar", "todas"] as const;
export type FiltroOrden = (typeof FILTROS_ORDEN)[number];

/**
 * Cuánto cambia el total de una recepción al corregir costos: facturado menos vigente.
 * En centavos, para no arrastrar errores de coma flotante.
 */
export function diferenciaDeCosto(lineas: { cantidad: number; vigente: number; facturado: number }[]): number {
  const centavos = lineas.reduce(
    (s, l) => s + Math.round(monto(l.cantidad, l.facturado) * 100) - Math.round(monto(l.cantidad, l.vigente) * 100),
    0,
  );
  return centavos / 100;
}
