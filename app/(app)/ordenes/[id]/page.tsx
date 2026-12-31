import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { ENLACE_BOTON, ENLACE_BOTON_PRIMARIO, TARJETA } from "@/components/estilos";
import { InsigniaEstado, InsigniaRevision } from "@/components/Insignias";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerTipos, leerUsuarios } from "@/lib/datos/consultas";
import { leerCierres, leerIngresos, leerLineasOrden, leerOrden, leerRecepciones } from "@/lib/datos/ordenes";
import { formatoDia, formatoFechaHora, formatoMoneda } from "@/lib/dominio/formato";
import { estaAbierta, numeroOrden, puedeCerrar, puedeRecibir, puedeRevisar } from "@/lib/dominio/ordenes";
import { FormularioCierre } from "./formulario-cierre";

export const metadata: Metadata = { title: "Orden de compra · Control de toallas" };

type Props = { params: Promise<{ id: string }> };

const TITULO = "mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500";

export default function PaginaOrden({ params }: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Detalle params={params} />
    </Suspense>
  );
}

async function Detalle({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const perfil = await requerirPerfil();
  const orden = await leerOrden(id);
  if (!orden) notFound();

  const [lineas, recepciones, cierres, tipos, usuarios] = await Promise.all([
    leerLineasOrden(id),
    leerRecepciones(id),
    leerCierres(id),
    leerTipos(),
    leerUsuarios(),
  ]);
  const ingresos = await leerIngresos(recepciones.map((r) => r.id));

  const toalla = (tipoId: string) => tipos.find((t) => t.id === tipoId)?.nombre ?? "—";
  const persona = (usuarioId: string) => usuarios.find((u) => u.id === usuarioId)?.nombre ?? "—";
  const posicion = (tipoId: string) => tipos.findIndex((t) => t.id === tipoId);
  const ordenadas = [...lineas].sort((a, b) => posicion(a.tipo_toalla_id) - posicion(b.tipo_toalla_id));

  const datos: [string, string | null][] = [
    ["Proveedor", orden.proveedor],
    ["Documento", orden.documento_ref],
    ["Fecha del pedido", formatoDia(orden.fecha_pedido)],
    ["Pedida por", persona(orden.creado_por)],
    ["Nota", orden.nota],
    ["Total pedido", orden.monto !== null ? formatoMoneda(orden.monto) : null],
  ];

  return (
    <div className="flex flex-col gap-5">
      <Link href="/ordenes" className="inline-flex min-h-11 items-center self-start text-sm font-medium text-teal-700 dark:text-teal-400">
        ← Órdenes
      </Link>
      <div className="flex items-center justify-between gap-3 lg:justify-start">
        <Encabezado titulo={numeroOrden(orden.numero)} />
        <InsigniaEstado estado={orden.estado} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
      <div className="flex min-w-0 flex-col gap-5">
      <dl className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm ${TARJETA}`}>
        {datos.map(([nombre, valor]) =>
          valor ? (
            <div key={nombre} className="col-span-2 grid grid-cols-subgrid">
              <dt className="text-slate-500">{nombre}</dt>
              <dd className="min-w-0 break-words text-right">{valor}</dd>
            </div>
          ) : null,
        )}
      </dl>

      {puedeRecibir(perfil.rol) && estaAbierta(orden.estado) ? (
        <Link href={`/ordenes/${id}/recibir`} className={ENLACE_BOTON_PRIMARIO}>
          Registrar lo recibido
        </Link>
      ) : null}

      <section aria-labelledby="titulo-lineas">
        <h2 id="titulo-lineas" className={TITULO}>
          Pedido
        </h2>
        <ul className="flex flex-col gap-3">
          {ordenadas.map((l) => (
            <li key={l.tipo_toalla_id} className={TARJETA}>
              <p className="font-semibold">{toalla(l.tipo_toalla_id)}</p>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
                <Cifra nombre="Pedidas" valor={l.cantidad} />
                <Cifra nombre="Recibidas" valor={l.recibida} />
                <Cifra nombre="Pendientes" valor={l.pendiente} />
              </dl>
              {l.cerrada > 0 || l.costo_unitario !== null ? (
                <p className="mt-2 flex justify-between gap-2 text-xs text-slate-500">
                  <span>{l.cerrada > 0 ? `${l.cerrada} cerradas sin recibir` : ""}</span>
                  {l.costo_unitario !== null ? <span>{formatoMoneda(l.costo_unitario)} c/u en la orden</span> : null}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      </div>

      <div className="flex min-w-0 flex-col gap-5">
      <section aria-labelledby="titulo-recepciones">
        <h2 id="titulo-recepciones" className={TITULO}>
          Recepciones
        </h2>
        {recepciones.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no ha llegado nada.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {recepciones.map((r) => (
              <li key={r.id} className={TARJETA}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{formatoFechaHora(r.fecha_recepcion)}</p>
                  <InsigniaRevision resultado={r.resultado} revertida={r.revertida} />
                </div>
                <p className="text-xs text-slate-500">
                  {persona(r.creado_por)}
                  {r.documento_ref ? ` · Guía ${r.documento_ref}` : ""}
                </p>
                <ul className="mt-1">
                  {ingresos
                    .filter((m) => m.recepcion_id === r.id)
                    .map((m) => (
                      <li key={m.id}>
                        <Link href={`/movimientos/${m.id}`} className="flex min-h-11 items-center justify-between gap-3">
                          <span className="text-sm underline underline-offset-2">{toalla(m.tipo_toalla_id)}</span>
                          <span className={`font-bold tabular-nums ${m.revertido_por_id ? "line-through opacity-60" : ""}`}>
                            {m.cantidad}
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
                {r.nota ? <p className="text-sm break-words">Nota: {r.nota}</p> : null}
                {r.revision_nota && !r.revertida ? <p className="text-sm break-words">Revisión: {r.revision_nota}</p> : null}
                {puedeRevisar(perfil.rol) && !r.revertida ? (
                  <Link href={`/ordenes/${id}/recepciones/${r.id}/revisar`} className={`mt-2 w-full ${ENLACE_BOTON}`}>
                    {r.resultado ? "Ver o corregir revisión" : "Revisar"}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {cierres.length > 0 ? (
        <section aria-labelledby="titulo-cierres">
          <h2 id="titulo-cierres" className={TITULO}>
            Cerrado sin recibir
          </h2>
          <ul className="flex flex-col gap-2">
            {cierres.map((c) => (
              <li key={c.id} className={`${TARJETA} py-2 text-sm`}>
                <p className="flex justify-between gap-3">
                  <span>{toalla(c.tipo_toalla_id)}</span>
                  <span className="font-bold tabular-nums">{c.cantidad}</span>
                </p>
                <p className="break-words">Motivo: {c.motivo}</p>
                <p className="text-xs text-slate-500">
                  {persona(c.creado_por)} · {formatoFechaHora(c.creado_en)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {puedeCerrar(perfil.rol) ? (
        <FormularioCierre
          key={id}
          ordenId={id}
          nadaRecibido={orden.recibida === 0}
          pendientes={ordenadas
            .filter((l) => l.pendiente > 0)
            .map((l) => ({ id: l.tipo_toalla_id, nombre: toalla(l.tipo_toalla_id), pendiente: l.pendiente }))}
        />
      ) : null}
      </div>
      </div>
    </div>
  );
}

function Cifra({ nombre, valor }: { nombre: string; valor: number }) {
  return (
    <div className="rounded-lg bg-slate-100 py-1.5 dark:bg-slate-800/60">
      <dt className="text-xs text-slate-600 dark:text-slate-400">{nombre}</dt>
      <dd className="font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}
