// @vitest-environment jsdom
// El campo Habitación sale solo con las causas que la requieren, se exige antes de
// confirmar y no se manda si se cambia a otra causa.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FormularioLote } from "./[tipo]/formulario-lote";
import { registrarLote } from "./actions";

vi.mock("./actions", () => ({ registrarLote: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "1" }) }));

const TOALLA = "3f0d3b0e-6a53-4c0e-9f5a-0f6d2f1f9a11";
const ROBO = "9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const OTRA = "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e";

let contenedor: HTMLDivElement;
let raiz: Root;

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("scrollTo", vi.fn());
  vi.clearAllMocks();
  contenedor = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(contenedor);
  await act(async () =>
    raiz.render(
      <FormularioLote
        tipo="perdida"
        toallas={[{ id: TOALLA, nombre: "Baño", saldos: { bodega: 0, en_uso: 10, lavanderia: 0 } }]}
        origenes={["en_uso"]}
        causas={[
          { id: ROBO, nombre: "Huésped se la llevó", requiere_habitacion: true },
          { id: OTRA, nombre: "Extravío interno", requiere_habitacion: false },
        ]}
        fechaMinima={null}
      />,
    ),
  );
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  contenedor.remove();
  vi.unstubAllGlobals();
});

const texto = () => contenedor.textContent ?? "";
const campo = () => contenedor.querySelector<HTMLInputElement>('input[name="habitacion"]');
const pulsar = (nombre: string) =>
  act(async () => [...contenedor.querySelectorAll("button")].find((b) => b.textContent === nombre)!.click());

/** React solo se entera del cambio si el valor entra por el setter nativo. */
async function escribir(selector: string, valor: string, evento = "input") {
  const nodo = contenedor.querySelector<HTMLInputElement>(selector)!;
  const poner = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(nodo), "value")!.set!;
  await act(async () => {
    poner.call(nodo, valor);
    nodo.dispatchEvent(new Event(evento, { bubbles: true }));
  });
}
const elegirCausa = (id: string) => escribir("select", id, "change");

describe("FormularioLote: habitación", () => {
  it("la exige con la causa de robo y la manda", async () => {
    vi.mocked(registrarLote).mockResolvedValue({ ok: true });
    expect(campo()).toBeNull();
    await elegirCausa(ROBO);
    await escribir(`#cantidad-${TOALLA}`, "1");

    await pulsar("Revisar");
    expect(texto()).toContain("Escribe el número de habitación");

    await escribir('input[name="habitacion"]', "204");
    await pulsar("Revisar");
    expect(texto()).toContain("Habitación204");
    await pulsar("Confirmar y guardar");

    expect(registrarLote).toHaveBeenCalledWith(expect.objectContaining({ causa_id: ROBO, habitacion: "204" }));
  });

  it("no la manda si la causa elegida no la pide", async () => {
    vi.mocked(registrarLote).mockResolvedValue({ ok: true });
    await elegirCausa(ROBO);
    await escribir('input[name="habitacion"]', "204");
    await elegirCausa(OTRA);
    expect(campo()).toBeNull();

    await escribir(`#cantidad-${TOALLA}`, "1");
    await pulsar("Revisar");
    await pulsar("Confirmar y guardar");

    expect(registrarLote).toHaveBeenCalledWith(expect.objectContaining({ causa_id: OTRA, habitacion: undefined }));
  });
});
