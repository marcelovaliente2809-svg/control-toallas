import { describe, expect, it } from "vitest";
import { esquemaFiltros, esquemaLote, esquemaReversion, type DatosLote } from "./movimientos";

const id = "3f0d3b0e-6a53-4c0e-9f5a-0f6d2f1f9a11";
const causa = "9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const entrega: DatosLote = { tipo: "entrega", lineas: [{ tipo_toalla_id: id, cantidad: 10 }], fecha: "", nota: "  " };
const falla = (datos: DatosLote) => {
  const r = esquemaLote.safeParse(datos);
  return r.success ? null : r.error.issues[0].message;
};

describe("esquemaLote", () => {
  it("fecha y nota vacías se omiten (la base usa la hora actual)", () => {
    const r = esquemaLote.parse(entrega);
    expect(r.fecha).toBeUndefined();
    expect(r.nota).toBeUndefined();
  });
  it("la fecha escrita es hora de Panamá", () => {
    expect(esquemaLote.parse({ ...entrega, fecha: "2026-02-28T21:30" }).fecha).toBe("2026-02-28T21:30:00-05:00");
  });
  it("exige al menos una línea, cantidades enteras positivas y sin repetir", () => {
    expect(falla({ ...entrega, lineas: [] })).toMatch(/al menos un tipo/);
    expect(falla({ ...entrega, lineas: [{ tipo_toalla_id: id, cantidad: 0 }] })).toMatch(/mayor que 0/);
    expect(falla({ ...entrega, lineas: [{ tipo_toalla_id: id, cantidad: 1.5 }] })).toMatch(/entero/);
    expect(falla({ ...entrega, lineas: [entrega.lineas[0], entrega.lineas[0]] })).toMatch(/repetido/);
  });
  it("no registra compras: nacen al recibir una orden", () => {
    expect(esquemaLote.safeParse({ ...entrega, tipo: "compra" }).success).toBe(false);
  });
  it("baja y pérdida exigen origen y causa; los demás no los admiten", () => {
    expect(falla({ ...entrega, tipo: "baja", causa_id: causa })).toMatch(/ubicación/);
    expect(falla({ ...entrega, tipo: "perdida", origen: "en_uso" })).toMatch(/causa es obligatoria/);
    expect(falla({ ...entrega, tipo: "perdida", origen: "en_uso", causa_id: causa })).toBeNull();
    expect(falla({ ...entrega, origen: "bodega" })).toMatch(/origen/);
  });
  it("la habitación va solo en bajas y pérdidas, recortada y con largo máximo", () => {
    const perdida: DatosLote = { ...entrega, tipo: "perdida", origen: "en_uso", causa_id: causa };
    expect(esquemaLote.parse({ ...perdida, habitacion: " 204 " }).habitacion).toBe("204");
    expect(esquemaLote.parse({ ...perdida, habitacion: "  " }).habitacion).toBeUndefined();
    expect(falla({ ...perdida, habitacion: "9".repeat(21) })).toMatch(/20 caracteres/);
    expect(falla({ ...entrega, habitacion: "204" })).toMatch(/habitación/);
  });
  it("no admite ajustes", () => {
    expect(esquemaLote.safeParse({ ...entrega, tipo: "ajuste" }).success).toBe(false);
  });
});

describe("esquemaReversion", () => {
  it("exige un motivo", () => {
    expect(esquemaReversion.safeParse({ id, motivo: "   " }).success).toBe(false);
    expect(esquemaReversion.safeParse({ id, motivo: "error de digitación" }).success).toBe(true);
  });
});

describe("esquemaFiltros (URL)", () => {
  it("ignora lo inválido en vez de fallar", () => {
    expect(esquemaFiltros.parse({ desde: "2026-02-30", tipo: "regalo", toalla: "1", pagina: "-3" })).toMatchObject({
      desde: undefined,
      tipo: undefined,
      toalla: undefined,
      pagina: 1,
    });
  });
  it("trata los campos vacíos del formulario como sin filtro", () => {
    expect(esquemaFiltros.parse({ desde: "", hasta: "", tipo: "", toalla: "", usuario: "" })).toEqual({ pagina: 1 });
  });
});
