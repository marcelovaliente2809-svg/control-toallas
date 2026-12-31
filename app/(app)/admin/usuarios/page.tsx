import type { Metadata } from "next";
import { Suspense } from "react";
import { Cargando } from "@/components/Cargando";
import { REJILLA } from "@/components/estilos";
import { requerirRol } from "@/lib/auth/sesion";
import { esRol } from "@/lib/dominio/roles";
import { formatoFecha } from "@/lib/dominio/formato";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";
import { FilaUsuario } from "./fila-usuario";
import { FormularioNuevoUsuario } from "./formulario-nuevo-usuario";

export const metadata: Metadata = { title: "Usuarios · Control de toallas" };

export default function PaginaUsuarios() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl dark:text-slate-50">Usuarios</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No hay registro público: solo tú puedes crear cuentas. Para quitar un acceso, desactiva al usuario (no se borra, para conservar su historia).
        </p>
      </div>

      {/* listUsers no se puede cachear: va detrás de Suspense para que la navegación sea instantánea */}
      <Suspense fallback={<Cargando />}>
        <Usuarios />
      </Suspense>
    </div>
  );
}

async function Usuarios() {
  const yo = await requerirRol("admin");
  const supabase = await crearClienteServidor();

  const { data: perfiles, error: errorPerfiles } = await supabase
    .from("perfiles")
    .select("id, nombre, rol, activo, creado_en")
    .order("nombre");

  // Los correos viven en auth.users: solo se pueden leer con la API de administración.
  const correos = new Map<string, string>();
  let avisoCorreos: string | null = null;
  try {
    const { data, error } = await crearClienteAdmin().auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error) throw error;
    data.users.forEach((u) => correos.set(u.id, u.email ?? ""));
  } catch (e) {
    avisoCorreos = e instanceof Error ? e.message : "No se pudieron leer los correos.";
  }

  return (
    <>
      <section aria-labelledby="titulo-nuevo" className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60">
        <h2 id="titulo-nuevo" className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">Nuevo usuario</h2>
        <FormularioNuevoUsuario />
      </section>

      <section aria-labelledby="titulo-lista">
        <h2 id="titulo-lista" className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50">
          Usuarios ({perfiles?.length ?? 0})
        </h2>
        {avisoCorreos ? (
          <p role="alert" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            No se pudieron cargar los correos: {avisoCorreos}
          </p>
        ) : null}
        {errorPerfiles ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            No se pudieron cargar los usuarios: {errorPerfiles.message}
          </p>
        ) : (
          <ul className={REJILLA}>
            {(perfiles ?? []).map((p) =>
              esRol(p.rol) ? (
                <FilaUsuario
                  key={p.id as string}
                  id={p.id as string}
                  email={correos.get(p.id as string) ?? ""}
                  nombre={p.nombre as string}
                  rol={p.rol}
                  activo={Boolean(p.activo)}
                  creado={formatoFecha(p.creado_en as string)}
                  esYo={p.id === yo.id}
                />
              ) : null,
            )}
          </ul>
        )}
      </section>
    </>
  );
}
