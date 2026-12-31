import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerTipos, leerUltimoCorte } from "@/lib/datos/consultas";
import { leerLineasOrden, leerOrden } from "@/lib/datos/ordenes";
import { fechaMinima } from "@/lib/dominio/fechas";
import { formatoDia } from "@/lib/dominio/formato";
import { numeroOrden, puedeRecibir } from "@/lib/dominio/ordenes";
import { FormularioRecepcion } from "./formulario-recepcion";

export const metadata: Metadata = { title: "Recibir compra · Control de toallas" };

type Props = { params: Promise<{ id: string }> };

export default function PaginaRecibir({ params }: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const perfil = await requerirPerfil();
  if (!puedeRecibir(perfil.rol)) redirect(`/ordenes/${id}`);
  const orden = await leerOrden(id);
  if (!orden) notFound();

  const [lineas, tipos, corte] = await Promise.all([leerLineasOrden(id), leerTipos(), leerUltimoCorte()]);

  // Ni antes del límite de atraso o del último conteo, ni antes del pedido.
  const porRegla = fechaMinima(perfil.rol, corte, new Date());
  const porPedido = `${orden.fecha_pedido}T00:00`;
  const minima = porRegla && porRegla > porPedido ? porRegla : porPedido;

  // Van todas las líneas, también las completas: tras guardar, el resumen las sigue necesitando.
  const toallas = tipos.flatMap((t) => {
    const linea = lineas.find((l) => l.tipo_toalla_id === t.id);
    return linea ? [{ id: t.id, nombre: t.nombre, pendiente: linea.pendiente }] : [];
  });

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/ordenes/${id}`} className="inline-flex min-h-11 items-center self-start text-sm font-medium text-teal-700 dark:text-teal-400">
        ← {numeroOrden(orden.numero)}
      </Link>
      <Encabezado
        titulo="Registrar lo recibido"
        descripcion={`${orden.proveedor ?? "Sin proveedor"} · pedido el ${formatoDia(orden.fecha_pedido)}`}
      />
      {orden.nota ? <p className="text-sm break-words">Nota del pedido: {orden.nota}</p> : null}
      <FormularioRecepcion ordenId={id} toallas={toallas} fechaMinima={minima} />
    </div>
  );
}
