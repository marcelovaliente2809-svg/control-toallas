import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerTipos } from "@/lib/datos/consultas";
import { diaPanama } from "@/lib/dominio/fechas";
import { puedeCrearOrden } from "@/lib/dominio/ordenes";
import { FormularioOrden } from "./formulario-orden";

export const metadata: Metadata = { title: "Nueva orden · Control de toallas" };

export default function PaginaNuevaOrden() {
  return (
    <div className="flex flex-col gap-5">
      <Encabezado titulo="Nueva orden de compra" descripcion="Pedir no suma a bodega: suma al registrar lo recibido." />
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  const perfil = await requerirPerfil();
  if (!puedeCrearOrden(perfil.rol)) redirect("/ordenes");
  const tipos = await leerTipos();

  return (
    <FormularioOrden
      toallas={tipos.filter((t) => t.activo).map((t) => ({ id: t.id, nombre: t.nombre }))}
      hoy={diaPanama(new Date())}
    />
  );
}
