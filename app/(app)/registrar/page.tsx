import type { Metadata } from "next";
import { Suspense } from "react";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { AccesosRegistro } from "@/components/AccesosRegistro";
import { requerirPerfil } from "@/lib/auth/sesion";

export const metadata: Metadata = { title: "Registrar · Control de toallas" };

export default function PaginaRegistrar() {
  return (
    <div className="flex flex-col gap-6">
      <Encabezado titulo="Registrar" descripcion="¿Qué pasó con las toallas?" />
      <Suspense fallback={<Cargando />}>
        <Opciones />
      </Suspense>
    </div>
  );
}

async function Opciones() {
  const perfil = await requerirPerfil();
  return <AccesosRegistro rol={perfil.rol} />;
}
