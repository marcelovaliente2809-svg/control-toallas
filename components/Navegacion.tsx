"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Enlace = { href: string; etiqueta: string; icono: "inicio" | "usuarios" };

const ICONOS = {
  inicio: "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10",
  usuarios: "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-3A3.5 3.5 0 0 0 6 17.5V19M11 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm9 8v-1.2a3 3 0 0 0-2.2-2.9M16 5.2a3 3 0 0 1 0 5.6",
} as const;

function Icono({ nombre }: { nombre: Enlace["icono"] }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONOS[nombre]} />
    </svg>
  );
}

export function Navegacion({ esAdmin, disposicion }: { esAdmin: boolean; disposicion: "lateral" | "inferior" }) {
  const ruta = usePathname();

  const enlaces: Enlace[] = [
    { href: "/", etiqueta: "Inicio", icono: "inicio" },
    ...(esAdmin ? [{ href: "/admin/usuarios", etiqueta: "Usuarios", icono: "usuarios" as const }] : []),
  ];

  const activo = (href: string) => (href === "/" ? ruta === "/" : ruta.startsWith(href));

  if (disposicion === "inferior") {
    return (
      <ul className="flex">
        {enlaces.map((e) => (
          <li key={e.href} className="flex-1">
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
