import { ETIQUETA_ESTADO, ETIQUETA_RESULTADO, type EstadoOrden, type ResultadoRevision } from "@/lib/dominio/ordenes";

const BASE = "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium";
const AMBAR = "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
const VERDE = "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
const GRIS = "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
const AZUL = "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300";
const ROJO = "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300";

const POR_ESTADO: Record<EstadoOrden, string> = {
  en_pedido: AZUL,
  parcial: AMBAR,
  recibida: VERDE,
  cerrada: GRIS,
  cancelada: GRIS,
};

export function InsigniaEstado({ estado }: { estado: EstadoOrden }) {
  return <span className={`${BASE} ${POR_ESTADO[estado]}`}>{ETIQUETA_ESTADO[estado]}</span>;
}

export function InsigniaRevision({ resultado, revertida }: { resultado: ResultadoRevision | null; revertida?: boolean }) {
  if (revertida) return <span className={`${BASE} ${GRIS}`}>Revertida</span>;
  if (!resultado) return <span className={`${BASE} ${AMBAR}`}>Por revisar</span>;
  return <span className={`${BASE} ${resultado === "conforme" ? VERDE : ROJO}`}>{ETIQUETA_RESULTADO[resultado]}</span>;
}
