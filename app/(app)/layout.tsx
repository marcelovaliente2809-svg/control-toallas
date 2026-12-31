import { Suspense, type ReactNode } from "react";
import { cerrarSesion } from "@/lib/auth/acciones";
import { requerirPerfil } from "@/lib/auth/sesion";
import { ETIQUETA_ROL } from "@/lib/dominio/roles";
import { Navegacion } from "@/components/Navegacion";

export default function LayoutApp({ children }: { children: ReactNode }) {
  // El acceso a la sesión es dinámico: va dentro de Suspense (Cache Components).
  return (
    <Suspense fallback={<p className="p-6 text-sm text-suave">Cargando…</p>}>
      <ConSesion>{children}</ConSesion>
    </Suspense>
  );
}

async function ConSesion({ children }: { children: ReactNode }) {
  const perfil = await requerirPerfil();
  return (
    <div className="min-h-dvh md:flex">
      {/* Escritorio: barra lateral */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-borde bg-superficie p-4 shadow-tarjeta md:flex dark:border-slate-800 dark:bg-slate-900">
        <p className="px-3 pb-4 text-lg font-bold text-slate-900 dark:text-slate-50">Control de toallas</p>
        <nav aria-label="Principal" className="flex-1">
          <Navegacion rol={perfil.rol} disposicion="lateral" />
        </nav>
        <div className="border-t border-borde pt-4 dark:border-slate-800">
          <p className="truncate px-3 text-sm font-medium text-slate-900 dark:text-slate-100">{perfil.nombre}</p>
          <p className="px-3 pb-3 text-xs text-suave">{ETIQUETA_ROL[perfil.rol]}</p>
          <form action={cerrarSesion}>
            <button type="submit" className="flex min-h-11 w-full items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        {/* Celular: cabecera */}
        <header className="flex items-center justify-between border-b border-borde bg-superficie px-4 py-2 shadow-tarjeta md:hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{perfil.nombre}</p>
            <p className="text-xs text-suave">{ETIQUETA_ROL[perfil.rol]}</p>
          </div>
          <form action={cerrarSesion}>
            <button type="submit" className="min-h-11 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
              Salir
            </button>
          </form>
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 p-4 md:p-8 lg:max-w-7xl">{children}</main>
      </div>

      {/* Celular: barra inferior */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-borde bg-superficie pb-[env(safe-area-inset-bottom)] md:hidden dark:border-slate-800 dark:bg-slate-900"
      >
        <Navegacion rol={perfil.rol} disposicion="inferior" />
      </nav>
    </div>
  );
}
