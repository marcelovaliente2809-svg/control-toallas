"use client";

import { useActionState } from "react";
import { ETIQUETA_ROL, ROLES, type Rol } from "@/lib/dominio/roles";
import type { EstadoFormulario } from "@/lib/validacion/acceso";
import { Boton } from "@/components/Boton";
import { actualizarUsuario } from "./actions";

const ESTADO_INICIAL: EstadoFormulario = {};

type Props = {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  creado: string;
  esYo: boolean;
};

export function FilaUsuario({ id, email, nombre, rol, activo, creado, esYo }: Props) {
  const [estado, accion, pendiente] = useActionState(actualizarUsuario, ESTADO_INICIAL);

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
            {nombre} {esYo ? <span className="text-xs font-normal text-slate-500">(tú)</span> : null}
          </p>
          <p className="truncate text-sm text-slate-600 dark:text-slate-400">{email || "—"}</p>
          <p className="text-xs text-slate-500">Creado el {creado}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
            activo
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
          }`}
        >
          {activo ? "Activo" : "Desactivado"}
        </span>
      </div>

      <form action={accion} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="nombre" value={nombre} />
        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor={`rol-${id}`}>Rol de {nombre}</label>
          {/* key: React ignora un defaultValue nuevo en <select> y al terminar la acción
              reinicia el formulario al valor montado. Se vuelve a montar con el rol guardado. */}
          <select
            key={rol}
            id={`rol-${id}`}
            name="rol"
            defaultValue={rol}
            disabled={esYo}
            className="h-12 min-w-40 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>{ETIQUETA_ROL[r]}</option>
            ))}
          </select>
          {/* Un select deshabilitado no se envía: se reenvía el valor actual. */}
          {esYo ? <input type="hidden" name="rol" value={rol} /> : null}

          <label className="flex min-h-12 items-center gap-2 text-sm text-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              name="activo"
              defaultChecked={activo}
              disabled={esYo}
              className="size-5 accent-teal-700"
            />
            Activo
          </label>
          {esYo ? <input type="hidden" name="activo" value="on" /> : null}

          <Boton type="submit" variante="secundario" disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar"}
          </Boton>
        </div>
        {estado.error ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{estado.error}</p> : null}
        {estado.exito ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{estado.exito}</p> : null}
      </form>
    </li>
  );
}
