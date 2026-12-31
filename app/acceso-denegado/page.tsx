import type { Metadata } from "next";
import { cerrarSesion } from "@/lib/auth/acciones";
import { Boton } from "@/components/Boton";
import { SUPERFICIE } from "@/components/estilos";

export const metadata: Metadata = { title: "Acceso denegado · Control de toallas" };

export default function PaginaAccesoDenegado() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className={`w-full max-w-sm rounded-2xl p-6 text-center ${SUPERFICIE} dark:shadow-sm`}>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">Cuenta desactivada</h1>
        <p className="mb-6 mt-2 text-sm text-suave dark:text-slate-400">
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
