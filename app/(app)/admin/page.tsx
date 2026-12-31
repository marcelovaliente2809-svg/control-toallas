import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { REJILLA_TRIPLE, TARJETA } from "@/components/estilos";
import { requerirRol } from "@/lib/auth/sesion";

export const metadata: Metadata = { title: "Administración · Control de toallas" };

const SECCIONES = [
  { href: "/admin/catalogos", titulo: "Catálogos", descripcion: "Tipos de toalla y causas" },
  { href: "/admin/usuarios", titulo: "Usuarios", descripcion: "Altas, roles y accesos" },
];

export default function PaginaAdmin() {
  return (
    <div className="flex flex-col gap-4">
      <Encabezado titulo="Administración" />
      <Suspense fallback={<Cargando />}>
        <Secciones />
      </Suspense>
    </div>
  );
}

async function Secciones() {
  await requerirRol("admin");
  return (
    <ul className={REJILLA_TRIPLE}>
      {SECCIONES.map((s) => (
        <li key={s.href}>
          <Link href={s.href} className={`flex min-h-16 flex-col justify-center ${TARJETA}`}>
            <span className="font-semibold text-teal-800 dark:text-teal-300">{s.titulo}</span>
            <span className="text-xs text-slate-600 dark:text-slate-400">{s.descripcion}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
