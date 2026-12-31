import { z } from "zod";

const nombre = z
  .string({ error: "Escribe el nombre" })
  .trim()
  .min(2, "El nombre es muy corto")
  .max(60, "El nombre es muy largo");

// Un formulario sin el campo manda null.
const idOpcional = z.preprocess((v) => v || undefined, z.uuid({ error: "Registro inválido" }).optional());
const activo = z.enum(["si", "no"]).transform((v) => v === "si");

export const esquemaTipoToalla = z.object({ id: idOpcional, nombre, activo });

export const esquemaMoverTipo = z.object({
  id: z.uuid({ error: "Registro inválido" }),
  direccion: z.enum(["-1", "1"]).transform(Number),
});

export const esquemaCausa = z
  .object({
    id: idOpcional,
    nombre,
    activo,
    // Ausente = no cambiar la marca (al crear, sin marca).
    requiere_habitacion: z.preprocess((v) => v || undefined, activo.optional()),
    aplica_a: z.preprocess((v) => v || undefined, z.enum(["baja", "perdida"], { error: "Elige baja o pérdida" }).optional()),
  })
  .refine((v) => v.id !== undefined || v.aplica_a !== undefined, {
    message: "Elige baja o pérdida",
    path: ["aplica_a"],
  });
