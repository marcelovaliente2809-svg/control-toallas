"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Rol } from "@/lib/dominio/roles";

type Enlace = { href: string; etiqueta: string; icono: keyof typeof ICONOS };

const ICONOS = {
  inicio: "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10",
  registrar: "M12 8v8M8 12h8M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  movimientos: "M7 4 4 7l3 3M4 7h13M17 14l3 3-3 3M20 17H7",
  ordenes: "M9 4h6v3H9V4ZM9 5.5H6v15h12v-15h-3M9 12h6M9 16h4",
  admin: "M5 7h14M5 12h14M5 17h14M9 5v4M15 10v4M8 15v4",
  catalogos: "M4 6h16M4 12h16M4 18h10",
  usuarios: "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-3A3.5 3.5 0 0 0 6 17.5V19M11 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm9 8v-1.2a3 3 0 0 0-2.2-2.9M16 5.2a3 3 0 0 1 0 5.6",
} as const;

function Icono({ nombre }: { nombre: Enlace["icono"] }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONOS[nombre]} />
    </svg>
  );
}

export function Navegacion({ rol, disposicion }: { rol: Rol; disposicion: "lateral" | "inferior" }) {
  const ruta = usePathname();

  // En el celular no caben seis: Catálogos y Usuarios van juntos en "Admin".
  const deAdmin: readonly Enlace[] =
    disposicion === "inferior"
      ? [{ href: "/admin", etiqueta: "Admin", icono: "admin" }]
      : [
          { href: "/admin/catalogos", etiqueta: "Catálogos", icono: "catalogos" },
          { href: "/admin/usuarios", etiqueta: "Usuarios", icono: "usuarios" },
        ];

  const enlaces: Enlace[] = [
    { href: "/", etiqueta: "Inicio", icono: "inicio" },
    { href: "/registrar", etiqueta: "Registrar", icono: "registrar" },
    { href: "/ordenes", etiqueta: "Órdenes", icono: "ordenes" },
    { href: "/movimientos", etiqueta: "Movimientos", icono: "movimientos" },
    ...(rol === "admin" ? deAdmin : []),
  ];

  const activo = (href: string) => (href === "/" ? ruta === "/" : ruta.startsWith(href));

  if (disposicion === "inferior") {
    return (
      <ul className="flex">
        {enlaces.map((e) => (
          <li key={e.href} className="min-w-0 flex-1">
            <Link
              href={e.href}
              aria-current={activo(e.href) ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                activo(e.href) ? "text-teal-700 dark:text-teal-400" : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Icono nombre={e.icono} />
              {e.etiqueta}
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="flex flex-col gap-1">
      {enlaces.map((e) => (
        <li key={e.href}>
          <Link
            href={e.href}
            aria-current={activo(e.href) ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium ${
              activo(e.href)
                ? "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300"
                : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Icono nombre={e.icono} />
            {e.etiqueta}
          </Link>
        </li>
      ))}
    </ul>
  );
}
