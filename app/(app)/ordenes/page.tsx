import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { ENLACE_BOTON_PRIMARIO, REJILLA_TRIPLE, TARJETA } from "@/components/estilos";
import { InsigniaEstado } from "@/components/Insignias";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerOrdenes, ORDENES_POR_LISTA } from "@/lib/datos/ordenes";
import { formatoDia, formatoMoneda } from "@/lib/dominio/formato";
import { numeroOrden, puedeCrearOrden, puedeRevisar, type FiltroOrden } from "@/lib/dominio/ordenes";
import { esquemaFiltroOrdenes } from "@/lib/validacion/ordenes";

export const metadata: Metadata = { title: "Órdenes · Control de toallas" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function PaginaOrdenes({ searchParams }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <Encabezado titulo="Órdenes de compra" />
      <Suspense fallback={<Cargando />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const ETIQUETA_FILTRO: Record<FiltroOrden, string> = { abiertas: "Abiertas", revisar: "Por revisar", todas: "Todas" };

const VACIO: Record<FiltroOrden, string> = {
  abiertas: "No hay órdenes con toallas por llegar.",
  revisar: "No hay recepciones por revisar.",
  todas: "Todavía no hay órdenes.",
};

async function Lista({ searchParams }: Props) {
  const { ver } = esquemaFiltroOrdenes.parse(await searchParams);
  const perfil = await requerirPerfil();
  const { ordenes, hayMas } = await leerOrdenes(ver);
  const filtros: FiltroOrden[] = puedeRevisar(perfil.rol) ? ["abiertas", "revisar", "todas"] : ["abiertas", "todas"];

  return (
    <>
      {puedeCrearOrden(perfil.rol) ? (
        <Link href="/ordenes/nueva" className={`${ENLACE_BOTON_PRIMARIO} lg:self-start`}>
          Nueva orden de compra
        </Link>
      ) : null}

      <nav aria-label="Filtrar órdenes" className="flex gap-2 lg:max-w-xl">
        {filtros.map((f) => (
          <Link
            key={f}
            href={f === "abiertas" ? "/ordenes" : `/ordenes?ver=${f}`}
            aria-current={ver === f ? "page" : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-lg border px-2 text-center text-sm font-medium ${
              ver === f ? "border-teal-700 bg-teal-700 text-white" : "border-borde-control bg-superficie dark:border-slate-700"
            }`}
          >
            {ETIQUETA_FILTRO[f]}
          </Link>
        ))}
      </nav>

      {ordenes.length === 0 ? (
        <p className="py-6 text-center text-sm text-suave">{VACIO[ver]}</p>
      ) : (
        <ul className={REJILLA_TRIPLE}>
          {ordenes.map((o) => (
            <li key={o.id}>
              <Link href={`/ordenes/${o.id}`} className={`block ${TARJETA}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{numeroOrden(o.numero)}</span>
                  <InsigniaEstado estado={o.estado} />
                </span>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-sm">{o.proveedor ?? "Sin proveedor"}</span>
                  <span className="shrink-0 text-xs text-suave">{formatoDia(o.fecha_pedido)}</span>
                </span>
                <span className="flex items-baseline justify-between gap-2 text-xs text-suave dark:text-slate-400">
                  <span>
                    {o.recibida} de {o.pedida} recibidas{o.cerrada > 0 ? ` · ${o.cerrada} sin recibir (cerradas)` : ""}
                  </span>
                  {o.monto !== null ? <span className="shrink-0">{formatoMoneda(o.monto)}</span> : null}
                </span>
                {o.por_revisar > 0 && puedeRevisar(perfil.rol) ? (
                  <span className="mt-1 block text-xs font-medium text-amber-700 dark:text-amber-400">
                    {o.por_revisar === 1 ? "1 recepción por revisar" : `${o.por_revisar} recepciones por revisar`}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {hayMas ? (
        <p className="text-center text-xs text-suave">Se muestran las {ORDENES_POR_LISTA} más recientes.</p>
      ) : null}
    </>
  );
}
