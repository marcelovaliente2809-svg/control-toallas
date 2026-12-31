import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { TARJETA } from "@/components/estilos";
import { Etiquetas, rutaDe } from "@/components/FilaMovimiento";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerCausas, leerLote, leerMovimiento, leerTipos, leerUsuarios } from "@/lib/datos/consultas";
import { leerRecepcion, leerRevisiones } from "@/lib/datos/ordenes";
import { formatoFechaHora, formatoMoneda } from "@/lib/dominio/formato";
import { ETIQUETA_TIPO, puedeRevertir, veCostos } from "@/lib/dominio/movimientos";
import { numeroOrden } from "@/lib/dominio/ordenes";
import { monto } from "@/lib/dominio/saldos";
import { FormularioReversion } from "./formulario-reversion";

export const metadata: Metadata = { title: "Movimiento · Control de toallas" };

type Props = { params: Promise<{ id: string }> };

export default function PaginaMovimiento({ params }: Props) {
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
  const m = await leerMovimiento(id);
  if (!m) notFound();

  const [tipos, causas, usuarios, lote] = await Promise.all([leerTipos(), leerCausas(), leerUsuarios(), leerLote(m.lote_id)]);
  const toalla = (tipoId: string) => tipos.find((t) => t.id === tipoId)?.nombre ?? "—";
  const conCostos = veCostos(perfil.rol);
  const enlazado = m.revertido_por_id ?? m.revierte_id;
  const otras = lote.filter((x) => x.id !== m.id);

  const recepcion = m.recepcion_id ? await leerRecepcion(m.recepcion_id) : null;
  // Si compras corrigió el costo al revisar, se muestra el original y el motivo.
  const corregido = conCostos && m.costo_vigente !== m.costo_unitario;
  const motivoCosto =
    corregido && m.recepcion_id
      ? (await leerRevisiones(m.recepcion_id)).flatMap((r) => r.costos).find((c) => c.tipo_toalla_id === m.tipo_toalla_id)?.motivo
      : null;

  const filas: [string, string | null | undefined][] = [
    ["Toalla", toalla(m.tipo_toalla_id)],
    ["Cantidad", String(m.cantidad)],
    ["Recorrido", rutaDe(m)],
    ["Causa", causas.find((c) => c.id === m.causa_id)?.nombre],
    ["Habitación", m.habitacion],
    ["Costo unitario", conCostos && m.costo_vigente !== null ? formatoMoneda(m.costo_vigente) : null],
    ["Costo en la orden", corregido && m.costo_unitario !== null ? formatoMoneda(m.costo_unitario) : null],
    ["Motivo del cambio", motivoCosto],
    ["Monto", conCostos && m.costo_vigente !== null ? formatoMoneda(monto(m.cantidad, m.costo_vigente)) : null],
    ["Proveedor", m.proveedor],
    ["Documento", m.documento_ref],
    ["Nota", m.nota],
    ["Fecha", formatoFechaHora(m.fecha_movimiento)],
    ["Registrado", formatoFechaHora(m.creado_en)],
    ["Por", usuarios.find((u) => u.id === m.creado_por)?.nombre ?? "—"],
  ];

  return (
    <div className="flex flex-col gap-4">
      <Link href="/movimientos" className="inline-flex min-h-11 items-center self-start text-sm font-medium text-teal-700 dark:text-teal-400">
        ← Movimientos
      </Link>
      <div className="flex items-center justify-between gap-3 lg:justify-start">
        <Encabezado titulo={ETIQUETA_TIPO[m.tipo]} />
        <Etiquetas m={m} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      <dl className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm ${TARJETA}`}>
        {filas.map(([nombre, valor]) =>
          valor ? (
            <div key={nombre} className="col-span-2 grid grid-cols-subgrid">
              <dt className="text-suave">{nombre}</dt>
              <dd className={`min-w-0 break-words text-right ${m.revertido_por_id && nombre === "Cantidad" ? "line-through" : ""}`}>
                {valor}
              </dd>
            </div>
          ) : null,
        )}
      </dl>

      <div className="flex flex-col gap-4">
      {recepcion ? (
        <Link href={`/ordenes/${recepcion.orden_id}`} className="inline-flex min-h-11 items-center self-start font-medium text-teal-700 underline dark:text-teal-400">
          Ver la orden {numeroOrden(recepcion.orden_numero)}
        </Link>
      ) : m.tipo === "compra" ? (
        <p className="text-sm text-suave">Compra directa (sin orden).</p>
      ) : null}

      {enlazado ? (
        <Link href={`/movimientos/${enlazado}`} className="inline-flex min-h-11 items-center self-start font-medium text-teal-700 underline dark:text-teal-400">
          {m.revertido_por_id ? "Fue revertido: ver la reversión" : "Ver el movimiento original"}
        </Link>
      ) : null}

      {otras.length > 0 ? (
        <section aria-labelledby="titulo-lote">
          <h2 id="titulo-lote" className="mb-2 text-sm font-semibold uppercase tracking-wide text-suave">
            En el mismo registro
          </h2>
          <ul className="flex flex-col gap-2">
            {otras.map((x) => (
              <li key={x.id}>
                <Link href={`/movimientos/${x.id}`} className={`flex min-h-11 items-center justify-between gap-3 ${TARJETA} py-2`}>
                  <span className={x.revertido_por_id ? "line-through opacity-60" : ""}>{toalla(x.tipo_toalla_id)}</span>
                  <span className="font-bold tabular-nums">{x.cantidad}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {puedeRevertir(perfil.rol, m) ? <FormularioReversion key={m.id} id={m.id} /> : null}
      </div>
      </div>
    </div>
  );
}
