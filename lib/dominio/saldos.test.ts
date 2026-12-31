import { describe, expect, it } from "vitest";
import { armarTablero, monto, valorizar, type FilaSaldo, type TipoToalla } from "./saldos";

const tipos: TipoToalla[] = [
  { id: "mano", nombre: "Mano", orden: 2, activo: true },
  { id: "bano", nombre: "Baño", orden: 1, activo: true },
  { id: "vieja", nombre: "Vieja", orden: 3, activo: false },
  { id: "resto", nombre: "Resto", orden: 4, activo: false },
];
const filas: FilaSaldo[] = [
  { tipo_toalla_id: "bano", ubicacion: "bodega", cantidad: 70 },
  { tipo_toalla_id: "bano", ubicacion: "en_uso", cantidad: 30 },
  { tipo_toalla_id: "mano", ubicacion: "lavanderia", cantidad: 5 },
  { tipo_toalla_id: "resto", ubicacion: "en_uso", cantidad: 2 },
];

describe("armarTablero", () => {
  const t = armarTablero(tipos, filas);
  it("respeta el orden y muestra desactivados solo si aún tienen toallas", () => {
    expect(t.renglones.map((r) => r.tipo.id)).toEqual(["bano", "mano", "resto"]);
  });
  it("suma por ubicación y en total", () => {
    expect(t.totales).toEqual({ bodega: 70, en_uso: 32, lavanderia: 5 });
    expect(t.total).toBe(107);
  });
  it("lo en pedido va aparte: no suma al total y muestra el tipo aunque esté desactivado", () => {
    const conPedido = armarTablero(tipos, filas, new Map([["bano", 40], ["vieja", 6]]));
    expect(conPedido.total).toBe(107);
    expect(conPedido.totalEnPedido).toBe(46);
    expect(conPedido.renglones.map((r) => [r.tipo.id, r.enPedido])).toEqual([
      ["bano", 40],
      ["mano", 0],
      ["vieja", 6],
      ["resto", 0],
    ]);
  });
});

describe("valorización", () => {
  it("no arrastra errores de coma flotante", () => {
    expect(monto(3, 0.1)).toBe(0.3);
    expect(monto(100, 2.35)).toBe(235);
  });
  it("suma lo que tiene costo y avisa lo que no", () => {
    const { renglones } = armarTablero(tipos, filas);
    const v = valorizar(renglones, new Map([["bano", 2.35], ["mano", null]]));
    expect(v.total).toBe(235);
    expect(v.porTipo.get("bano")).toBe(235);
    expect(v.sinCosto).toEqual(["Mano", "Resto"]);
  });
});
