import type { Metadata } from "next";
import { requerirPerfil } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { ETIQUETA_ROL } from "@/lib/dominio/roles";

export const metadata: Metadata = { title: "Inicio · Control de toallas" };

const UBICACIONES = [
  { clave: "bodega", etiqueta: "Bodega" },
  { clave: "en_uso", etiqueta: "En uso" },
  { clave: "lavanderia", etiqueta: "Lavandería" },
] as const;

export default async function PaginaInicio() {
  const perfil = await requerirPerfil();
  const supabase = await crearClienteServidor();

  // El saldo nunca se guarda: v_saldos lo calcula desde los movimientos.
  const { data, error } = await supabase.from("v_saldos").select("ubicacion, cantidad");

  const totales = new Map<string, number>();
  for (const fila of data ?? []) {
    totales.set(fila.ubicacion, (totales.get(fila.ubicacion) ?? 0) + (fila.cantidad as number));
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Hola, {perfil.nombre}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Rol: {ETIQUETA_ROL[perfil.rol]}</p>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          No se pudieron cargar los saldos: {error.message}
        </p>
      ) : (
        <section aria-labelledby="titulo-saldos">
          <h2 id="titulo-saldos" className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Toallas por ubicación
          </h2>
          <ul className="grid grid-cols-3 gap-3">
            {UBICACIONES.map((u) => (
              <li key={u.clave} className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-800 dark:bg-slate-900/60">
                <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {(totales.get(u.clave) ?? 0).toLocaleString("es-PA")}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{u.etiqueta}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Registrar movimientos, conteos y reportes llegan en las siguientes fases.
          </p>
        </section>
      )}
    </div>
  );
}
