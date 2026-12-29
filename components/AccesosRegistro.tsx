import Link from "next/link";
import { DESCRIPCION_TIPO, ETIQUETA_TIPO, tiposRegistrables } from "@/lib/dominio/movimientos";
import type { Rol } from "@/lib/dominio/roles";

/** Un botón grande por cada movimiento que el rol puede registrar. */
export function AccesosRegistro({ rol }: { rol: Rol }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {tiposRegistrables(rol).map((tipo) => (
        <li key={tipo}>
          <Link
            href={`/registrar/${tipo}`}
            className="flex h-full min-h-24 flex-col justify-center gap-1 rounded-xl border border-slate-200 bg-white p-3 hover:border-teal-600 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <span className="font-semibold text-teal-800 dark:text-teal-300">{ETIQUETA_TIPO[tipo]}</span>
            <span className="text-xs text-slate-600 dark:text-slate-400">{DESCRIPCION_TIPO[tipo]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
