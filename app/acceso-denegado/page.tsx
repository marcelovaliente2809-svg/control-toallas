import type { Metadata } from "next";
import { cerrarSesion } from "@/lib/auth/acciones";
import { Boton } from "@/components/Boton";

export const metadata: Metadata = { title: "Acceso denegado · Control de toallas" };

export default function PaginaAccesoDenegado() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900/60">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">Cuenta desactivada</h1>
        <p className="mb-6 mt-2 text-sm text-slate-600 dark:text-slate-400">
          Tu usuario no tiene acceso al sistema. Si crees que es un error, habla con el administrador.
        </p>
        <form action={cerrarSesion}>
          <Boton type="submit" variante="secundario" className="w-full">
            Cerrar sesión
          </Boton>
        </form>
      </div>
    </main>
  );
}
