import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerCausas, leerSaldos, leerTipos, leerUltimoCorte } from "@/lib/datos/consultas";
import { fechaMinima } from "@/lib/dominio/fechas";
import {
  DESCRIPCION_TIPO,
  esBajaOPerdida,
  esTipoRegistrable,
  ETIQUETA_TIPO,
  origenesBaja,
  puedeRegistrar,
  RUTA_TIPO,
} from "@/lib/dominio/movimientos";
import { armarTablero } from "@/lib/dominio/saldos";
import { FormularioLote } from "./formulario-lote";

export const metadata: Metadata = { title: "Registrar · Control de toallas" };

type Props = { params: Promise<{ tipo: string }> };

export default function PaginaRegistrarTipo({ params }: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Props) {
  const { tipo } = await params;
  if (!esTipoRegistrable(tipo)) notFound();
  const perfil = await requerirPerfil();
  if (!puedeRegistrar(perfil.rol, tipo)) redirect("/registrar");

  const [tipos, saldos, causas, corte] = await Promise.all([
    leerTipos(),
    leerSaldos(),
    esBajaOPerdida(tipo) ? leerCausas() : Promise.resolve([]),
    leerUltimoCorte(),
  ]);

  const { renglones } = armarTablero(tipos, saldos);
  const toallas = renglones
    .filter((r) => r.tipo.activo)
    .map((r) => ({ id: r.tipo.id, nombre: r.tipo.nombre, saldos: r.cantidades }));

  const fijo = RUTA_TIPO[tipo].origen;
  const origenes = esBajaOPerdida(tipo) ? origenesBaja(perfil.rol) : fijo ? [fijo] : [];

  return (
    <div className="flex flex-col gap-5">
      <Encabezado titulo={`Registrar ${ETIQUETA_TIPO[tipo].toLowerCase()}`} descripcion={DESCRIPCION_TIPO[tipo]} />
      <FormularioLote
        tipo={tipo}
        toallas={toallas}
        origenes={origenes}
        causas={causas.filter((c) => c.activo && c.aplica_a === tipo)}
        fechaMinima={fechaMinima(perfil.rol, corte, new Date())}
      />
    </div>
  );
}
