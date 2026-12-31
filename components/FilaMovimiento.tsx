import Link from "next/link";
import { TARJETA } from "@/components/estilos";
import type { Movimiento } from "@/lib/datos/consultas";
import { formatoFechaHora, formatoMoneda } from "@/lib/dominio/formato";
import { ETIQUETA_TIPO, ETIQUETA_UBICACION } from "@/lib/dominio/movimientos";
import { monto } from "@/lib/dominio/saldos";

export function rutaDe(m: Pick<Movimiento, "origen" | "destino">): string {
  const desde = m.origen ? ETIQUETA_UBICACION[m.origen] : "Fuera";
  const hacia = m.destino ? ETIQUETA_UBICACION[m.destino] : "Fuera";
  return `${desde} → ${hacia}`;
}

export function Etiquetas({ m }: { m: Movimiento }) {
  const clase = "rounded-full px-2 py-0.5 text-xs font-medium";
  if (m.revertido_por_id) {
    return <span className={`${clase} bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300`}>Revertido</span>;
  }
  if (m.revierte_id) {
    return <span className={`${clase} bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300`}>Reversión</span>;
  }
  return null;
}

type Props = {
  m: Movimiento;
  toalla: string;
  persona: string;
  conCostos: boolean;
};

export function FilaMovimiento({ m, toalla, persona, conCostos }: Props) {
  const enlazado = m.revertido_por_id ?? m.revierte_id;
  return (
    <li className={TARJETA}>
      <Link href={`/movimientos/${m.id}`} className={`block min-h-11 ${m.revertido_por_id ? "line-through dark:opacity-60" : ""}`}>
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">{ETIQUETA_TIPO[m.tipo]}</span>
          <span className="text-xs text-suave">{formatoFechaHora(m.fecha_movimiento)}</span>
        </span>
        <span className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm">{toalla}</span>
          <span className="text-xl font-bold tabular-nums">{m.cantidad}</span>
        </span>
        <span className="flex items-baseline justify-between gap-2 text-xs text-suave dark:text-slate-400">
          <span className="min-w-0 break-words">
            {rutaDe(m)}
            {m.habitacion ? ` · Hab. ${m.habitacion}` : null} · {persona}
          </span>
          {conCostos && m.costo_vigente !== null ? (
            <span className="shrink-0">{formatoMoneda(monto(m.cantidad, m.costo_vigente))}</span>
          ) : null}
        </span>
      </Link>
      {enlazado ? (
        <div className="flex items-center justify-between gap-2 border-t border-borde pt-1 dark:border-slate-800">
          <Etiquetas m={m} />
          <Link href={`/movimientos/${enlazado}`} className="inline-flex min-h-11 items-center text-sm font-medium text-teal-700 underline dark:text-teal-400">
            {m.revertido_por_id ? "Ver reversión" : "Ver original"}
          </Link>
        </div>
      ) : null}
    </li>
  );
}
