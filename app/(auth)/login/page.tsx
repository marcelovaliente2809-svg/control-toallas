import type { Metadata } from "next";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = { title: "Iniciar sesión · Control de toallas" };

export default function PaginaLogin() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/60">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Control de toallas</h1>
        <p className="mb-6 mt-1 text-sm text-slate-600 dark:text-slate-400">
          Inicia sesión con el correo que te dio el administrador.
        </p>
        <FormularioLogin />
      </div>
    </main>
  );
}
