import Link from "next/link";
import { DESCRIPCION_TIPO, ETIQUETA_TIPO, tiposRegistrables } from "@/lib/dominio/movimientos";
import { puedeCrearOrden, puedeRecibir } from "@/lib/dominio/ordenes";
import type { Rol } from "@/lib/dominio/roles";

/** Un botón grande por cada cosa que el rol puede registrar. */
export function AccesosRegistro({ rol }: { rol: Rol }) {
  const accesos = [
    ...(puedeCrearOrden(rol)
      ? [{ href: "/ordenes/nueva", titulo: "Nueva orden de compra", descripcion: "Pedir al proveedor" }]
      : []),
    ...(puedeRecibir(rol) ? [{ href: "/ordenes", titulo: "Recibir compra", descripcion: "Del proveedor a bodega" }] : []),
    ...tiposRegistrables(rol).map((tipo) => ({
      href: `/registrar/${tipo}`,
      titulo: ETIQUETA_TIPO[tipo],
      descripcion: DESCRIPCION_TIPO[tipo],
    })),
  ];

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]">
      {accesos.map((a) => (
        <li key={a.href}>
          <Link
            href={a.href}
            className="flex h-full min-h-24 flex-col justify-center gap-1 rounded-xl border border-slate-200 bg-white p-3 hover:border-teal-600 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <span className="font-semibold text-teal-800 lg:text-lg dark:text-teal-300">{a.titulo}</span>
            <span className="text-xs text-slate-600 lg:text-sm dark:text-slate-400">{a.descripcion}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
