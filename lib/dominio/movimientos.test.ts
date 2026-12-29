import { describe, expect, it } from "vitest";
import { origenesBaja, puedeRevertir, tiposRegistrables, veCostos } from "./movimientos";

describe("matriz de permisos (PLAN.md §3)", () => {
  it("cada rol registra solo lo suyo y nadie registra ajustes", () => {
    expect(tiposRegistrables("compras")).toEqual(["compra", "baja", "perdida"]);
    expect(tiposRegistrables("housekeeping")).toEqual(["entrega", "envio_lavanderia", "retorno", "baja", "perdida"]);
    expect(tiposRegistrables("admin")).toEqual(["compra", "entrega", "envio_lavanderia", "retorno", "baja", "perdida"]);
  });
  it("compras solo da de baja desde bodega", () => {
    expect(origenesBaja("compras")).toEqual(["bodega"]);
    expect(origenesBaja("housekeeping")).toEqual(["bodega", "en_uso", "lavanderia"]);
  });
  it("housekeeping no ve costos", () => {
    expect(veCostos("housekeeping")).toBe(false);
    expect(veCostos("compras")).toBe(true);
    expect(veCostos("admin")).toBe(true);
  });
  it("solo el admin revierte, una vez, y nunca reversiones ni ajustes", () => {
    const libre = { tipo: "entrega", revierte_id: null, revertido_por_id: null } as const;
    expect(puedeRevertir("admin", libre)).toBe(true);
    expect(puedeRevertir("housekeeping", libre)).toBe(false);
    expect(puedeRevertir("compras", libre)).toBe(false);
    expect(puedeRevertir("admin", { ...libre, revertido_por_id: "x" })).toBe(false);
    expect(puedeRevertir("admin", { ...libre, revierte_id: "x" })).toBe(false);
    expect(puedeRevertir("admin", { ...libre, tipo: "ajuste" })).toBe(false);
  });
});
