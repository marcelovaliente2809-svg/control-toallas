import { describe, expect, it } from "vitest";
import { formatoFecha, formatoFechaHora, formatoMoneda } from "./formato";

describe("formato es-PA / America/Panama", () => {
  it("moneda en USD con separador de miles y dos decimales", () => {
    expect(formatoMoneda(1234.5)).toBe("$1,234.50");
  });
  it("la fecha se calcula en hora de Panamá, no en UTC", () => {
    // 2026-03-01 02:30 UTC = 2026-02-28 21:30 en Panamá (UTC-5)
    expect(formatoFecha("2026-03-01T02:30:00Z")).toBe("28/02/2026");
  });
  it("fecha y hora dd/mm/aaaa HH:mm", () => {
    expect(formatoFechaHora("2026-03-01T02:30:00Z")).toBe("28/02/2026 21:30");
  });
});

describe("formatoMoneda: casos extra", () => {
  it("cero y negativos", () => {
    expect(formatoMoneda(0)).toBe("$0.00");
    expect(formatoMoneda(-1234.5)).toBe("-$1,234.50");
  });
});
