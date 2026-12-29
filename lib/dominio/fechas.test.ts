import { describe, expect, it } from "vitest";
import { aCampoFechaHora, desdeCampoFechaHora, diaPanama, fechaMinima, sumarDias } from "./fechas";

// 2026-03-01 02:30 UTC = 2026-02-28 21:30 en Panamá
const AHORA = new Date("2026-03-01T02:30:00Z");

describe("fechas en America/Panama", () => {
  it("el día y la hora salen en Panamá, no en UTC", () => {
    expect(aCampoFechaHora(AHORA)).toBe("2026-02-28T21:30");
    expect(diaPanama(AHORA)).toBe("2026-02-28");
  });
  it("el valor del campo se interpreta como hora de Panamá", () => {
    expect(new Date(desdeCampoFechaHora("2026-02-28T21:30")!).toISOString()).toBe("2026-03-01T02:30:00.000Z");
  });
  it("rechaza fechas que no existen", () => {
    expect(desdeCampoFechaHora("2026-02-30T10:00")).toBeNull();
    expect(desdeCampoFechaHora("2026-02-10T24:00")).toBeNull();
    expect(desdeCampoFechaHora("ayer")).toBeNull();
  });
  it("suma días cruzando de mes", () => {
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("fechaMinima (atraso y último conteo)", () => {
  it("5 días atrás para compras y housekeeping; sin límite para admin", () => {
    expect(fechaMinima("housekeeping", null, AHORA)).toBe("2026-02-23T00:00");
    expect(fechaMinima("compras", null, AHORA)).toBe("2026-02-23T00:00");
    expect(fechaMinima("admin", null, AHORA)).toBeNull();
  });
  it("un conteo aprobado más reciente manda, redondeado al minuto siguiente", () => {
    expect(fechaMinima("admin", "2026-02-27T15:00:20Z", AHORA)).toBe("2026-02-27T10:01");
    expect(fechaMinima("housekeeping", "2026-02-27T15:00:00Z", AHORA)).toBe("2026-02-27T10:00");
  });
  it("un conteo viejo no amplía el límite de atraso", () => {
    expect(fechaMinima("housekeeping", "2026-01-01T12:00:00Z", AHORA)).toBe("2026-02-23T00:00");
  });
});
