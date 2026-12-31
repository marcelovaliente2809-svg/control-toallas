import { describe, expect, it } from "vitest";
import {
  esquemaCierre,
  esquemaFiltroOrdenes,
  esquemaOrden,
  esquemaRecepcion,
  esquemaRevision,
  type DatosRevision,
} from "./ordenes";

const id = "3f0d3b0e-6a53-4c0e-9f5a-0f6d2f1f9a11";
const linea = { tipo_toalla_id: id, cantidad: 10 };
const error = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? null : r.error!.issues[0].message;

describe("esquemaOrden", () => {
  it("exige costo por línea y acepta coma decimal", () => {
    expect(esquemaOrden.parse({ lineas: [{ ...linea, costo_unitario: "12,50" }] }).lineas[0].costo_unitario).toBe("12.50");
    expect(error(esquemaOrden.safeParse({ lineas: [{ ...linea, costo_unitario: "" }] }))).toMatch(/costo/);
    expect(error(esquemaOrden.safeParse({ lineas: [{ ...linea, costo_unitario: "-1" }] }))).toMatch(/costo/);
    expect(error(esquemaOrden.safeParse({ lineas: [] }))).toMatch(/al menos un tipo/);
  });
  it("los opcionales vacíos se omiten", () => {
    const r = esquemaOrden.parse({ lineas: [{ ...linea, costo_unitario: "1" }], fecha_pedido: "", proveedor: " ", nota: "" });
    expect([r.fecha_pedido, r.proveedor, r.nota]).toEqual([undefined, undefined, undefined]);
    expect(error(esquemaOrden.safeParse({ lineas: [{ ...linea, costo_unitario: "1" }], fecha_pedido: "2026-02-30" }))).toMatch(/Fecha/);
  });
});

describe("esquemaRecepcion", () => {
  it("cantidades positivas, sin repetir y con hora de Panamá", () => {
    expect(esquemaRecepcion.parse({ orden_id: id, lineas: [linea], fecha: "2026-02-28T21:30" }).fecha).toBe("2026-02-28T21:30:00-05:00");
    expect(error(esquemaRecepcion.safeParse({ orden_id: id, lineas: [linea, linea] }))).toMatch(/repetido/);
    expect(error(esquemaRecepcion.safeParse({ orden_id: id, lineas: [{ ...linea, cantidad: 0 }] }))).toMatch(/mayor que 0/);
  });
});

describe("esquemaRevision", () => {
  const base: DatosRevision = { recepcion_id: id, resultado: "conforme", costos: [] };
  const falla = (datos: Partial<DatosRevision>) => error(esquemaRevision.safeParse({ ...base, ...datos }));

  it("la novedad exige nota", () => {
    expect(falla({ resultado: "con_novedad", nota: "  " })).toMatch(/novedad/);
    expect(falla({ resultado: "con_novedad", nota: "llegaron manchadas" })).toBeNull();
  });
  it("corregir un costo exige motivo, y un motivo sin costo se rechaza", () => {
    const costos = [{ tipo_toalla_id: id, costo_unitario: "6" }];
    expect(falla({ costos })).toMatch(/motivo del cambio de costo es obligatorio/);
    expect(falla({ costos, motivo_costo: "factura F-9" })).toBeNull();
    expect(falla({ motivo_costo: "factura F-9" })).toMatch(/ningún costo/);
  });
});

describe("esquemaCierre y filtro", () => {
  it("exige motivo; sin tipo cierra todo", () => {
    expect(error(esquemaCierre.safeParse({ orden_id: id, tipo_toalla_id: "", motivo: "  " }))).toMatch(/motivo/);
    expect(esquemaCierre.parse({ orden_id: id, tipo_toalla_id: "", motivo: "sin stock" }).tipo_toalla_id).toBeUndefined();
  });
  it("un filtro inválido muestra las abiertas", () => {
    expect(esquemaFiltroOrdenes.parse({ ver: "otra" }).ver).toBe("abiertas");
    expect(esquemaFiltroOrdenes.parse({}).ver).toBe("abiertas");
  });
});
