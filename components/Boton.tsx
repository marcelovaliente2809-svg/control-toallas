import type { ButtonHTMLAttributes } from "react";

type Variante = "primario" | "secundario" | "peligro";

const ESTILOS: Record<Variante, string> = {
  primario: "bg-teal-700 text-white hover:bg-teal-800 disabled:bg-teal-700/50",
  secundario:
    "border border-borde-control bg-superficie text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800",
  peligro: "bg-red-700 text-white hover:bg-red-800 disabled:bg-red-700/50",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante };

/** Botón con área táctil de al menos 48px de alto. */
export function Boton({ variante = "primario", className = "", ...resto }: Props) {
  return (
    <button
      className={`inline-flex h-12 min-w-12 items-center justify-center rounded-lg px-5 text-base font-semibold transition disabled:cursor-not-allowed ${ESTILOS[variante]} ${className}`}
      {...resto}
    />
  );
}
