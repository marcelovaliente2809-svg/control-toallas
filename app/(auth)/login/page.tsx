import type { Metadata } from "next";
import { FormularioLogin } from "./formulario-login";
import { SUPERFICIE } from "@/components/estilos";

export const metadata: Metadata = { title: "Iniciar sesión · Control de toallas" };

export default function PaginaLogin() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className={`w-full max-w-sm rounded-2xl p-6 ${SUPERFICIE} dark:shadow-sm`}>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Control de toallas</h1>
        <p className="mb-6 mt-1 text-sm text-suave dark:text-slate-400">
          Inicia sesión con el correo que te dio el administrador.
        </p>
        <FormularioLogin />
      </div>
    </main>
  );
}
