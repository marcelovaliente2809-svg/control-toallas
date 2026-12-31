// @vitest-environment jsdom
// Lo que las pantallas deciden antes de llamar a la base: excedentes, costo obligatorio,
// costo facturado con motivo, y que el resumen no cambie cuando la pantalla se refresca.
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearOrden, registrarRecepcion, revisarRecepcion } from "./actions";
import { FormularioRevision } from "./[id]/recepciones/[recepcionId]/revisar/formulario-revision";
import { FormularioRecepcion } from "./[id]/recibir/formulario-recepcion";
import { FormularioOrden } from "./nueva/formulario-orden";

vi.mock("./actions", () => ({ crearOrden: vi.fn(), registrarRecepcion: vi.fn(), revisarRecepcion: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "1" }) }));

const TOALLA = "3f0d3b0e-6a53-4c0e-9f5a-0f6d2f1f9a11";
const ORDEN = "9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

let contenedor: HTMLDivElement;
let raiz: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("scrollTo", vi.fn());
  vi.clearAllMocks();
  contenedor = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(contenedor);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  contenedor.remove();
  vi.unstubAllGlobals();
});

const montar = (nodo: ReactNode) => act(async () => raiz.render(nodo));
const texto = () => contenedor.textContent ?? "";
const buscar = <T extends Element>(selector: string) => contenedor.querySelector<T>(selector)!;
const boton = (nombre: string) => [...contenedor.querySelectorAll("button")].find((b) => b.textContent === nombre)!;
const pulsar = (elemento: HTMLElement) => act(async () => elemento.click());
const radio = (etiqueta: string) =>
  [...contenedor.querySelectorAll("label")].find((l) => l.textContent === etiqueta)!.querySelector("input")!;

/** React solo se entera del cambio si el valor entra por el setter nativo. */
async function escribir(selector: string, valor: string) {
  const campo = buscar<HTMLInputElement>(selector);
  const poner = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), "value")!.set!;
  await act(async () => {
    poner.call(campo, valor);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const cantidad = `#cantidad-${TOALLA}`;

describe("FormularioOrden", () => {
  it("pide el costo y manda la orden", async () => {
    vi.mocked(crearOrden).mockResolvedValue({ ok: true, id: ORDEN });
    await montar(<FormularioOrden toallas={[{ id: TOALLA, nombre: "Baño" }]} hoy="2026-12-29" />);

    await escribir(cantidad, "100");
    await pulsar(boton("Revisar"));
    expect(texto()).toContain("Falta el costo unitario de «Baño»");

    await escribir('input[inputmode="decimal"]', "5,25");
    await pulsar(boton("Revisar"));
    expect(texto()).toContain("$525.00");
    await pulsar(boton("Confirmar y crear orden"));

    expect(crearOrden).toHaveBeenCalledWith(
      expect.objectContaining({ lineas: [{ tipo_toalla_id: TOALLA, cantidad: 100, costo_unitario: "5,25" }] }),
    );
    expect(texto()).toContain("todavía no suma a bodega");
  });
});

describe("FormularioRecepcion", () => {
  const formulario = (pendiente: number) => (
    <FormularioRecepcion ordenId={ORDEN} toallas={[{ id: TOALLA, nombre: "Baño", pendiente }]} fechaMinima="2026-12-29T00:00" />
  );

  it("empieza vacío y no deja recibir más de lo pendiente", async () => {
    await montar(formulario(40));
    expect(buscar<HTMLInputElement>(cantidad).value).toBe("");

    await escribir(cantidad, "41");
    await pulsar(boton("Revisar"));

    expect(texto()).toContain("quedan 40 pendientes");
    expect(registrarRecepcion).not.toHaveBeenCalled();
  });

  it("tras guardar conserva el resumen aunque ya no quede pendiente", async () => {
    vi.mocked(registrarRecepcion).mockImplementation(async () => {
      raiz.render(formulario(0)); // como revalidatePath
      return { ok: true };
    });
    await montar(formulario(40));

    await escribir(cantidad, "40");
    await pulsar(boton("Revisar"));
    await pulsar(boton("Confirmar y guardar"));

    expect(texto()).toContain("ya están en bodega");
    expect(texto()).toContain("Completa lo pedido");
  });
});

describe("FormularioRevision", () => {
  const formulario = (vigente: number) => (
    <FormularioRevision
      ordenId={ORDEN}
      recepcionId={ORDEN}
      lineas={[{ id: TOALLA, nombre: "Baño", cantidad: 60, deLaOrden: 5, vigente }]}
    />
  );
  const costoFacturado = 'input[aria-label="Costo facturado: Baño"]';

  it("el costo facturado exige motivo y muestra la diferencia antes de guardar", async () => {
    vi.mocked(revisarRecepcion).mockImplementation(async () => {
      raiz.render(formulario(6));
      return { ok: true };
    });
    await montar(formulario(5));

    await pulsar(buscar<HTMLInputElement>('input[type="checkbox"]'));
    await escribir(costoFacturado, "6");
    await pulsar(radio("Conforme"));
    await pulsar(boton("Revisar"));
    expect(texto()).toContain("El motivo del cambio de costo es obligatorio");

    await escribir('input[maxlength="300"]', "factura F-9");
    await pulsar(boton("Revisar"));
    expect(texto()).toContain("$5.00 → $6.00");
    expect(texto()).toContain("+$60.00");

    await pulsar(boton("Confirmar y guardar"));
    expect(revisarRecepcion).toHaveBeenCalledWith(
      expect.objectContaining({
        resultado: "conforme",
        costos: [{ tipo_toalla_id: TOALLA, costo_unitario: "6" }],
        motivo_costo: "factura F-9",
      }),
    );
    // El resumen sigue mostrando el antes y el después, no el costo ya refrescado.
    expect(texto()).toContain("$5.00 → $6.00");
  });

  it("sin marcar otro costo no manda ninguno", async () => {
    vi.mocked(revisarRecepcion).mockResolvedValue({ ok: true });
    await montar(formulario(5));

    await pulsar(radio("Con novedad"));
    await pulsar(boton("Revisar"));
    expect(texto()).toContain("Describe la novedad");

    await escribir("textarea", "llegaron manchadas");
    await pulsar(boton("Revisar"));
    await pulsar(boton("Confirmar y guardar"));

    expect(revisarRecepcion).toHaveBeenCalledWith(expect.objectContaining({ costos: [], motivo_costo: "" }));
  });
});
