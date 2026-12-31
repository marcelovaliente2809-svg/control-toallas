// Formatos de presentación (PLAN.md §1): zona America/Panama, moneda USD, fechas dd/mm/aaaa.
// Los cortes de día y de mes se calculan SIEMPRE en esta zona, nunca con la del navegador.
//
// No se confía en el locale `es-PA` para el orden de la fecha ni para el símbolo de la
// moneda: según la versión de ICU da "02/28/2026" y "USD 1,234.50". Se arma explícito.

export const ZONA_HORARIA = "America/Panama";

const numero = new Intl.NumberFormat("es-PA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const partesFecha = new Intl.DateTimeFormat("es-PA", {
  timeZone: ZONA_HORARIA,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function partes(valor: Date | string) {
  const p = Object.fromEntries(
    partesFecha.formatToParts(new Date(valor)).map((parte) => [parte.type, parte.value]),
  );
  return { dia: p.day, mes: p.month, anio: p.year, hora: p.hour, minuto: p.minute };
}

/** $1,234.50 (USD). Los negativos salen como -$1,234.50. */
export function formatoMoneda(monto: number): string {
  const texto = numero.format(Math.abs(monto));
  return `${monto < 0 ? "-" : ""}$${texto}`;
}

/** "aaaa-mm-dd" (una fecha sin hora, como la del pedido) -> dd/mm/aaaa, sin convertir zonas. */
export function formatoDia(dia: string): string {
  const [anio, mes, d] = dia.split("-");
  return `${d}/${mes}/${anio}`;
}

/** dd/mm/aaaa en hora de Panamá. */
export function formatoFecha(valor: Date | string): string {
  const { dia, mes, anio } = partes(valor);
  return `${dia}/${mes}/${anio}`;
}

/** dd/mm/aaaa HH:mm en hora de Panamá. */
export function formatoFechaHora(valor: Date | string): string {
  const { dia, mes, anio, hora, minuto } = partes(valor);
  return `${dia}/${mes}/${anio} ${hora}:${minuto}`;
}
