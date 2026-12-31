// Tipos de movimiento, ubicaciones y permisos (PLAN.md §2 y §3).
// Espejo de las reglas de la base para pintar la UI: la autoridad es registrar_lote().
// Las compras no se registran aquí: nacen al recibir una orden (lib/dominio/ordenes.ts).

import type { Rol } from "@/lib/dominio/roles";

export const UBICACIONES = ["bodega", "en_uso", "lavanderia"] as const;
export type Ubicacion = (typeof UBICACIONES)[number];

export const ETIQUETA_UBICACION: Record<Ubicacion, string> = {
  bodega: "Bodega",
  en_uso: "En habitación",
  lavanderia: "Lavandería",
};

/** El nombre del lugar dentro de una frase: "hay 5 en habitación". */
export const LUGAR_UBICACION: Record<Ubicacion, string> = {
  bodega: "bodega",
  en_uso: "habitación",
  lavanderia: "lavandería",
};

/** Los que se pueden registrar a mano. 'ajuste' solo nace de un conteo aprobado. */
export const TIPOS_REGISTRABLES = [
  "entrega",
  "envio_lavanderia",
  "retorno",
  "baja",
  "perdida",
] as const;
export type TipoRegistrable = (typeof TIPOS_REGISTRABLES)[number];

export const TIPOS_MOVIMIENTO = ["compra", ...TIPOS_REGISTRABLES, "ajuste"] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

export const ETIQUETA_TIPO: Record<TipoMovimiento, string> = {
  compra: "Compra recibida",
  entrega: "Entrega",
  envio_lavanderia: "Envío a lavandería",
  retorno: "Retorno",
  baja: "Baja",
  perdida: "Pérdida",
  ajuste: "Ajuste",
};

export const DESCRIPCION_TIPO: Record<TipoRegistrable, string> = {
  entrega: "De bodega a habitación",
  envio_lavanderia: "De habitación a lavandería",
  retorno: "De lavandería a bodega",
  baja: "Desgaste, mancha o rotura",
  perdida: "Faltan toallas",
};

export function esTipoRegistrable(valor: unknown): valor is TipoRegistrable {
  return typeof valor === "string" && (TIPOS_REGISTRABLES as readonly string[]).includes(valor);
}

export function esTipoMovimiento(valor: unknown): valor is TipoMovimiento {
  return typeof valor === "string" && (TIPOS_MOVIMIENTO as readonly string[]).includes(valor);
}

export function esBajaOPerdida(tipo: TipoMovimiento): tipo is "baja" | "perdida" {
  return tipo === "baja" || tipo === "perdida";
}

const ROLES_POR_TIPO: Record<TipoRegistrable, readonly Rol[]> = {
  entrega: ["housekeeping", "admin"],
  envio_lavanderia: ["housekeeping", "admin"],
  retorno: ["housekeeping", "admin"],
  baja: ["compras", "housekeeping", "admin"],
  perdida: ["compras", "housekeeping", "admin"],
};

export function puedeRegistrar(rol: Rol, tipo: TipoRegistrable): boolean {
  return ROLES_POR_TIPO[tipo].includes(rol);
}

export function tiposRegistrables(rol: Rol): TipoRegistrable[] {
  return TIPOS_REGISTRABLES.filter((tipo) => puedeRegistrar(rol, tipo));
}

/** Origen y destino que fija el tipo. En baja y pérdida el origen lo elige la persona. */
export const RUTA_TIPO: Record<TipoRegistrable, { origen: Ubicacion | null; destino: Ubicacion | null }> = {
  entrega: { origen: "bodega", destino: "en_uso" },
  envio_lavanderia: { origen: "en_uso", destino: "lavanderia" },
  retorno: { origen: "lavanderia", destino: "bodega" },
  baja: { origen: null, destino: null },
  perdida: { origen: null, destino: null },
};

/** De dónde puede sacar toallas este rol en una baja o pérdida. */
export function origenesBaja(rol: Rol): readonly Ubicacion[] {
  return rol === "compras" ? ["bodega"] : UBICACIONES;
}

/** §3: compras y admin ven costos y montos; housekeeping no. */
export function veCostos(rol: Rol): boolean {
  return rol === "compras" || rol === "admin";
}

export function puedeRevertir(
  rol: Rol,
  movimiento: { tipo: TipoMovimiento; revierte_id: string | null; revertido_por_id: string | null },
): boolean {
  return (
    rol === "admin" &&
    movimiento.tipo !== "ajuste" &&
    movimiento.revierte_id === null &&
    movimiento.revertido_por_id === null
  );
}
