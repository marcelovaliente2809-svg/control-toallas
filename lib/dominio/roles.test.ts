import { describe, expect, it } from "vitest";
import { ROLES, esRol } from "./roles";

describe("roles", () => {
  it("coincide con el enum rol de la base de datos", () => {
    expect([...ROLES]).toEqual(["compras", "housekeeping", "admin"]);
  });
  it("esRol valida valores desconocidos", () => {
    expect(esRol("admin")).toBe(true);
    expect(esRol("root")).toBe(false);
    expect(esRol(undefined)).toBe(false);
  });
});
