import { z } from "zod";
import { esDia } from "@/lib/dominio/fechas";
import { FILTROS_ORDEN, RESULTADOS_REVISION } from "@/lib/dominio/ordenes";
import { cantidad, costo, fechaHoraOpcional, textoOpcional } from "@/lib/validacion/movimientos";

const tipoToalla = z.uuid({ error: "Tipo de toalla inválido" });
const orden = z.uuid({ error: "Orden inválida" });

const sinRepetidos = (lineas: { tipo_toalla_id: string }[]) =>
  new Set(lineas.map((l) => l.tipo_toalla_id)).size === lineas.length;

const motivo = z
  .string({ error: "Escribe el motivo" })
  .trim()
  .min(3, "Escribe el motivo (mín. 3 caracteres)")
  .max(300, "Máximo 300 caracteres");

export const esquemaOrden = z.object({
  lineas: z
    .array(z.object({ tipo_toalla_id: tipoToalla, cantidad: cantidad(), costo_unitario: costo }))
    .min(1, "Indica la cantidad de al menos un tipo de toalla")
    .refine(sinRepetidos, "Hay un tipo de toalla repetido"),
  // Vacío = hoy (lo pone la base, en hora de Panamá)
  fecha_pedido: z
    .string()
    .refine((v) => v === "" || esDia(v), "Fecha inválida")
    .transform((v) => v || undefined)
    .optional(),
  proveedor: textoOpcional(120),
  documento_ref: textoOpcional(60),
  nota: textoOpcional(500),
});

export const esquemaRecepcion = z.object({
  orden_id: orden,
  lineas: z
    .array(z.object({ tipo_toalla_id: tipoToalla, cantidad: cantidad() }))
    .min(1, "Indica la cantidad recibida de al menos un tipo de toalla")
    .refine(sinRepetidos, "Hay un tipo de toalla repetido"),
  fecha: fechaHoraOpcional,
  documento_ref: textoOpcional(60),
  nota: textoOpcional(500),
});

export const esquemaRevision = z
  .object({
    recepcion_id: z.uuid({ error: "Recepción inválida" }),
    resultado: z.enum(RESULTADOS_REVISION, { error: "Indica si está conforme o con novedad" }),
    nota: textoOpcional(500),
    costos: z
      .array(z.object({ tipo_toalla_id: tipoToalla, costo_unitario: costo }))
      .refine(sinRepetidos, "Hay un tipo de toalla repetido"),
    motivo_costo: textoOpcional(300),
  })
  .superRefine((v, ctx) => {
    const falla = (message: string) => ctx.addIssue({ code: "custom", message });
    if (v.resultado === "con_novedad" && !v.nota) falla("Describe la novedad en la nota");
    if (v.costos.length > 0 && !v.motivo_costo) falla("El motivo del cambio de costo es obligatorio");
    if (v.costos.length === 0 && v.motivo_costo) falla("Escribiste un motivo de costo pero ningún costo facturado");
  });

export const esquemaCierre = z.object({
  orden_id: orden,
  // "" = todo lo pendiente
  tipo_toalla_id: z
    .union([z.literal(""), tipoToalla])
    .transform((v) => v || undefined),
  motivo,
});

/** Filtro de /ordenes: viene de la URL, así que lo inválido se ignora. */
export const esquemaFiltroOrdenes = z.object({ ver: z.enum(FILTROS_ORDEN).catch("abiertas") });

export type DatosOrden = z.input<typeof esquemaOrden>;
export type DatosRecepcion = z.input<typeof esquemaRecepcion>;
export type DatosRevision = z.input<typeof esquemaRevision>;
