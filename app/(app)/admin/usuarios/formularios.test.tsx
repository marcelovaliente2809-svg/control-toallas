// @vitest-environment jsdom
// React 19 reinicia el formulario al terminar una acción, y el reinicio devuelve cada <select>
// al defaultValue con el que se montó: la pantalla mostraba el valor viejo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Rol } from "@/lib/dominio/roles";
import { actualizarUsuario, crearUsuario } from "./actions";
import { FilaUsuario } from "./fila-usuario";
import { FormularioNuevoUsuario } from "./formulario-nuevo-usuario";

vi.mock("./actions", () => ({ actualizarUsuario: vi.fn(), crearUsuario: vi.fn() }));

let contenedor: HTMLDivElement;
let raiz: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  contenedor = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(contenedor);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  contenedor.remove();
  vi.unstubAllGlobals();
});

const selectRol = () => contenedor.querySelector<HTMLSelectElement>('select[name="rol"]')!;
const enviar = () => act(async () => contenedor.querySelector("form")!.requestSubmit());

const fila = (rol: Rol) => (
  <ul>
    <FilaUsuario id="u1" email="ana@test.local" nombre="Ana" rol={rol} activo creado="1/1/2026" esYo={false} />
  </ul>
);

describe("FilaUsuario", () => {
  it("después de Guardar muestra el rol nuevo", async () => {
    // Como revalidatePath: la acción guarda y la fila recibe el rol nuevo como prop.
    vi.mocked(actualizarUsuario).mockImplementation(async (_previo, datos) => {
      raiz.render(fila(datos.get("rol") as Rol));
      return { exito: "Cambios guardados." };
    });
    await act(async () => raiz.render(fila("housekeeping")));

    selectRol().value = "compras";
    await enviar();

    expect(contenedor.textContent).toContain("Cambios guardados.");
    expect(selectRol().value).toBe("compras");
  });

  it("si Guardar falla, muestra el rol que sigue guardado", async () => {
    vi.mocked(actualizarUsuario).mockResolvedValue({ error: "No se pudo" });
    await act(async () => raiz.render(fila("housekeeping")));

    selectRol().value = "compras";
    await enviar();

    expect(selectRol().value).toBe("housekeeping");
  });
});

describe("FormularioNuevoUsuario", () => {
  it("tras un error conserva el rol elegido", async () => {
    vi.mocked(crearUsuario).mockResolvedValue({
      campos: { password: "Mínimo 10 caracteres" },
      valores: { nombre: "Ana", email: "ana@test.local", rol: "compras" },
    });
    await act(async () => raiz.render(<FormularioNuevoUsuario />));

    selectRol().value = "compras";
    await enviar();

    expect(selectRol().value).toBe("compras");
  });
});
