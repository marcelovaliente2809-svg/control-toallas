import type { ReactNode } from "react";

const ESTILOS = {
  error: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
  exito: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  alerta: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
};

export function Aviso({ tipo, children }: { tipo: keyof typeof ESTILOS; children: ReactNode }) {
  return (
    <p role={tipo === "exito" ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-sm ${ESTILOS[tipo]}`}>
      {children}
    </p>
  );
}
