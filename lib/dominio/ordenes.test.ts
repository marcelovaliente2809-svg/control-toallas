import { describe, expect, it } from "vitest";
import {
  diferenciaDeCosto,
  estaAbierta,
  numeroOrden,
  puedeCerrar,
  puedeCrearOrden,
  puedeRecibir,
  puedeRevisar,
} from "./ordenes";

describe("permisos de órdenes (PLAN.md §3)", () => {
  it("compras pide, revisa y cierra, pero no recibe", () => {
    expect([puedeCrearOrden, puedeRecibir, puedeRevisar, puedeCerrar].map((f) => f("compras"))).toEqual([true, false, true, true]);
  });
  it("housekeeping solo recibe", () => {
    expect([puedeCrearOrden, puedeRecibir, puedeRevisar, puedeCerrar].map((f) => f("housekeeping"))).toEqual([false, true, false, false]);
  });
  it("admin hace todo", () => {
    expect([puedeCrearOrden, puedeRecibir, puedeRevisar, puedeCerrar].map((f) => f("admin"))).toEqual([true, true, true, true]);
  });
});

describe("órdenes", () => {
  it("numera con cuatro cifras", () => {
    expect(numeroOrden(12)).toBe("OC-0012");
    expect(numeroOrden(12345)).toBe("OC-12345");
  });
  it("solo lo que tiene pendiente está abierto", () => {
    expect(["en_pedido", "parcial", "recibida", "cerrada", "cancelada"].filter((e) => estaAbierta(e as never))).toEqual([
      "en_pedido",
      "parcial",
    ]);
  });
  it("calcula la diferencia de costo sin errores de coma flotante", () => {
    expect(diferenciaDeCosto([{ cantidad: 60, vigente: 5, facturado: 6 }])).toBe(60);
    expect(diferenciaDeCosto([{ cantidad: 3, vigente: 0.2, facturado: 0.1 }, { cantidad: 1, vigente: 1, facturado: 1.3 }])).toBe(0);
  });
});
