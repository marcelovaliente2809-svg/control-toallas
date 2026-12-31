import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { TARJETA } from "@/components/estilos";
import { InsigniaRevision } from "@/components/Insignias";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerTipos, leerUsuarios } from "@/lib/datos/consultas";
import { leerIngresos, leerRecepcion, leerRevisiones } from "@/lib/datos/ordenes";
import { formatoFechaHora, formatoMoneda } from "@/lib/dominio/formato";
import { numeroOrden, puedeRevisar } from "@/lib/dominio/ordenes";
import { FormularioRevision } from "./formulario-revision";

export const metadata: Metadata = { title: "Revisar recepción · Control de toallas" };

type Props = { params: Promise<{ id: string; recepcionId: string }> };

export default function PaginaRevisar({ params }: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Props) {
  const { id, recepcionId } = await params;
  const uuid = z.uuid();
  if (!uuid.safeParse(id).success || !uuid.safeParse(recepcionId).success) notFound();
  const perfil = await requerirPerfil();
  if (!puedeRevisar(perfil.rol)) redirect(`/ordenes/${id}`);

  const recepcion = await leerRecepcion(recepcionId);
  if (!recepcion || recepcion.orden_id !== id) notFound();

  const [ingresos, revisiones, tipos, usuarios] = await Promise.all([
    leerIngresos([recepcionId]),
    leerRevisiones(recepcionId),
    leerTipos(),
    leerUsuarios(),
  ]);
  const toalla = (tipoId: string) => tipos.find((t) => t.id === tipoId)?.nombre ?? "—";
  const persona = (usuarioId: string) => usuarios.find((u) => u.id === usuarioId)?.nombre ?? "—";

  // Lo que entró y no se revirtió, en el orden del catálogo
  const lineas = tipos.flatMap((t) => {
    const m = ingresos.find((x) => x.tipo_toalla_id === t.id && !x.revertido_por_id);
    if (!m || m.costo_unitario === null || m.costo_vigente === null) return [];
    return [{ id: t.id, nombre: t.nombre, cantidad: m.cantidad, deLaOrden: m.costo_unitario, vigente: m.costo_vigente }];
  });

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/ordenes/${id}`} className="inline-flex min-h-11 items-center self-start text-sm font-medium text-teal-700 dark:text-teal-400">
        ← {numeroOrden(recepcion.orden_numero)}
      </Link>
      <div className="flex items-center justify-between gap-3 lg:justify-start">
        <Encabezado
          titulo="Revisar recepción"
          descripcion={`${formatoFechaHora(recepcion.fecha_recepcion)} · ${persona(recepcion.creado_por)}`}
        />
        <InsigniaRevision resultado={recepcion.resultado} revertida={recepcion.revertida} />
      </div>
      {recepcion.documento_ref ? <p className="text-sm">Guía: {recepcion.documento_ref}</p> : null}
      {recepcion.nota ? <p className="text-sm break-words">Nota de quien recibió: {recepcion.nota}</p> : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
      <div className="min-w-0">
      {recepcion.revertida ? (
        <p className="text-sm text-slate-500">Esta recepción fue revertida: no hay nada que revisar.</p>
      ) : (
        <FormularioRevision ordenId={id} recepcionId={recepcionId} lineas={lineas} />
      )}
      </div>

      {revisiones.length > 0 ? (
        <section aria-labelledby="titulo-historial">
          <h2 id="titulo-historial" className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Historial de revisiones
          </h2>
          <ul className="flex flex-col gap-2">
            {revisiones.map((r) => (
              <li key={r.id} className={`${TARJETA} py-2 text-sm`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    {persona(r.creado_por)} · {formatoFechaHora(r.creado_en)}
                  </span>
                  <InsigniaRevision resultado={r.resultado} />
                </div>
                {r.nota ? <p className="mt-1 break-words">{r.nota}</p> : null}
                {r.costos.map((c) => (
                  <p key={c.tipo_toalla_id} className="mt-1">
                    {toalla(c.tipo_toalla_id)}: costo facturado {formatoMoneda(c.costo_unitario)}
                  </p>
                ))}
                {r.costos.length > 0 ? <p className="break-words text-xs text-slate-500">Motivo: {r.costos[0].motivo}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      </div>
    </div>
  );
}
