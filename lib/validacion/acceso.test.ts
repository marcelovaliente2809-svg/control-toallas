import { describe, expect, it } from "vitest";
import { erroresPorCampo, esquemaActualizarUsuario, esquemaLogin, esquemaNuevoUsuario } from "./acceso";

describe("esquemaLogin", () => {
  it("normaliza el correo (espacios y mayúsculas)", () => {
    const r = esquemaLogin.parse({ email: "  Ana@Hotel.COM ", password: "x" });
    expect(r.email).toBe("ana@hotel.com");
  });
  it("rechaza correo inválido y contraseña vacía", () => {
    const r = esquemaLogin.safeParse({ email: "no-es-correo", password: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(erroresPorCampo(r.error)).sort()).toEqual(["email", "password"]);
  });
});

describe("esquemaNuevoUsuario", () => {
  const valido = { nombre: "Luis Pérez", email: "luis@hotel.com", password: "una-clave-larga-1", rol: "housekeeping" };
  it("acepta datos válidos", () => {
    expect(esquemaNuevoUsuario.safeParse(valido).success).toBe(true);
  });
  it("exige contraseña de al menos 10 caracteres", () => {
    const r = esquemaNuevoUsuario.safeParse({ ...valido, password: "corta" });
    expect(r.success).toBe(false);
  });
  it("rechaza contraseñas de más de 72 caracteres (límite de bcrypt)", () => {
    expect(esquemaNuevoUsuario.safeParse({ ...valido, password: "a".repeat(73) }).success).toBe(false);
  });
  it("rechaza roles que no existen", () => {
    expect(esquemaNuevoUsuario.safeParse({ ...valido, rol: "superadmin" }).success).toBe(false);
  });
});

describe("esquemaActualizarUsuario", () => {
  const id = "3f0d3b0e-6a53-4c0e-9f5a-0f6d2f1f9a11";
  it("interpreta el checkbox: 'on' = activo, ausente = inactivo", () => {
    expect(esquemaActualizarUsuario.parse({ id, nombre: "Ana", rol: "admin", activo: "on" }).activo).toBe(true);
    expect(esquemaActualizarUsuario.parse({ id, nombre: "Ana", rol: "admin", activo: null }).activo).toBe(false);
  });
  it("rechaza un id que no es uuid", () => {
    expect(esquemaActualizarUsuario.safeParse({ id: "1", nombre: "Ana", rol: "admin", activo: "on" }).success).toBe(false);
  });
});
