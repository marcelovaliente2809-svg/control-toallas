// Días y horas en America/Panama. Panamá es UTC−5 todo el año (sin horario de
// verano), así que el desfase es fijo. Nunca se usa la zona del navegador.

import { ZONA_HORARIA } from "@/lib/dominio/formato";
import type { Rol } from "@/lib/dominio/roles";

const DESFASE = "-05:00";

/** PLAN.md §1: compras y housekeeping registran con hasta 5 días de atraso. */
export const DIAS_DE_ATRASO = 5;

const partes = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_HORARIA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Valor para <input type="datetime-local">: "aaaa-mm-ddThh:mm" en hora de Panamá. */
export function aCampoFechaHora(fecha: Date | string): string {
  const p = Object.fromEntries(partes.formatToParts(new Date(fecha)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Día calendario "aaaa-mm-dd" en Panamá. */
export function diaPanama(fecha: Date | string): string {
  return aCampoFechaHora(fecha).slice(0, 10);
}

export function sumarDias(dia: string, n: number): string {
  const fecha = new Date(`${dia}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + n);
  return fecha.toISOString().slice(0, 10);
}

export function esDia(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

/** Instante en que empieza el día en Panamá. */
export function inicioDelDia(dia: string): string {
  return `${dia}T00:00:00${DESFASE}`;
}

/** Convierte el valor de un datetime-local (hora de Panamá) a un instante ISO; null si no es válido. */
export function desdeCampoFechaHora(valor: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d$/.exec(valor);
  if (!m || !esDia(m[1])) return null;
  return `${valor}:00${DESFASE}`;
}

/**
 * Fecha más antigua que la base aceptará (§2.4 regla 4), como valor de datetime-local.
 * null = sin límite.
 */
export function fechaMinima(rol: Rol, ultimoCorte: string | null, ahora: Date): string | null {
  const porAtraso = rol === "admin" ? null : `${sumarDias(diaPanama(ahora), -DIAS_DE_ATRASO)}T00:00`;
  // El corte se redondea hacia arriba al minuto: antes de él la base rechaza.
  const porCorte = ultimoCorte
    ? aCampoFechaHora(new Date(Math.ceil(new Date(ultimoCorte).getTime() / 60000) * 60000))
    : null;
  if (porAtraso && porCorte) return porAtraso > porCorte ? porAtraso : porCorte;
  return porAtraso ?? porCorte;
}
