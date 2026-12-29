import { z } from "zod";
import { desdeCampoFechaHora, esDia } from "@/lib/dominio/fechas";
import {
  esBajaOPerdida,
  TIPOS_MOVIMIENTO,
  TIPOS_REGISTRABLES,
  UBICACIONES,
} from "@/lib/dominio/movimientos";

export const CANTIDAD_MAXIMA = 100_000;

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => v || undefined)
    .optional();

/** "12", "12.5" o "12,50". Se manda como texto para no pasar por coma flotante. */
export const costo = z
  .string()
  .trim()
  .regex(/^\d{1,8}([.,]\d{1,2})?$/, "El costo debe ser un número con hasta 2 decimales, sin separador de miles")
  .transform((v) => v.replace(",", "."));

const linea = z.object({
  tipo_toalla_id: z.uuid({ error: "Tipo de toalla inválido" }),
  cantidad: z
    .number({ error: "Cantidad inválida" })
    .int("La cantidad debe ser un número entero")
    .min(1, "La cantidad debe ser mayor que 0")
    .max(CANTIDAD_MAXIMA, "La cantidad es demasiado grande"),
  costo_unitario: costo.optional(),
});

export const esquemaLote = z
  .object({
    tipo: z.enum(TIPOS_REGISTRABLES, { error: "Tipo de movimiento inválido" }),
    lineas: z.array(linea).min(1, "Indica la cantidad de al menos un tipo de toalla"),
    // Vacío = ahora. Si viene, es la hora de Panamá de un datetime-local.
    fecha: z
      .string()
      .optional()
      .transform((v, ctx) => {
        if (!v) return undefined;
        const iso = desdeCampoFechaHora(v);
        if (!iso) {
          ctx.addIssue({ code: "custom", message: "Fecha inválida" });
          return z.NEVER;
        }
        return iso;
      }),
    causa_id: z.uuid({ error: "Causa inválida" }).optional(),
    origen: z.enum(UBICACIONES, { error: "Ubicación inválida" }).optional(),
    proveedor: textoOpcional(120),
    documento_ref: textoOpcional(60),
    nota: textoOpcional(500),
  })
  .superRefine((v, ctx) => {
    const falla = (message: string) => ctx.addIssue({ code: "custom", message });
    if (esBajaOPerdida(v.tipo)) {
      if (!v.origen) falla("Indica de qué ubicación salen las toallas");
      if (!v.causa_id) falla("La causa es obligatoria en bajas y pérdidas");
    } else {
      if (v.origen) falla("El origen solo se indica en bajas y pérdidas");
      if (v.causa_id) falla("Solo las bajas y pérdidas llevan causa");
    }
    if (v.tipo === "compra") {
      if (v.lineas.some((l) => l.costo_unitario === undefined)) falla("Falta el costo unitario");
    } else {
      if (v.lineas.some((l) => l.costo_unitario !== undefined)) falla("Solo las compras llevan costo");
      if (v.proveedor || v.documento_ref) falla("El proveedor y el documento solo aplican a compras");
    }
    if (new Set(v.lineas.map((l) => l.tipo_toalla_id)).size !== v.lineas.length) {
      falla("Hay un tipo de toalla repetido");
    }
  });

export type DatosLote = z.input<typeof esquemaLote>;

export const esquemaReversion = z.object({
  id: z.uuid({ error: "Movimiento inválido" }),
  motivo: z
    .string({ error: "Escribe el motivo" })
    .trim()
    .min(3, "Escribe el motivo (mín. 3 caracteres)")
    .max(300, "Máximo 300 caracteres"),
});

// Filtros de /movimientos: vienen de la URL, así que lo inválido se ignora.
const ignorarSiFalla = <T extends z.ZodType>(esquema: T) => esquema.optional().catch(undefined);
const dia = z.string().refine(esDia);

export const esquemaFiltros = z.object({
  desde: ignorarSiFalla(dia),
  hasta: ignorarSiFalla(dia),
  tipo: ignorarSiFalla(z.enum(TIPOS_MOVIMIENTO)),
  toalla: ignorarSiFalla(z.uuid()),
  usuario: ignorarSiFalla(z.uuid()),
  pagina: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export type Filtros = z.output<typeof esquemaFiltros>;
