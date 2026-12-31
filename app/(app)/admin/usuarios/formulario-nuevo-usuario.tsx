"use client";

import { useActionState } from "react";
import { ETIQUETA_ROL, ROLES } from "@/lib/dominio/roles";
import { LARGO_MINIMO_CLAVE, type EstadoFormulario } from "@/lib/validacion/acceso";
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";
import { crearUsuario } from "./actions";

const ESTADO_INICIAL: EstadoFormulario = {};

export function FormularioNuevoUsuario() {
  const [estado, accion, pendiente] = useActionState(crearUsuario, ESTADO_INICIAL);

  return (
    // key: tras un éxito, el formulario se vuelve a montar vacío
    <form key={estado.exito ?? "nuevo"} action={accion} className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start" noValidate>
      <Campo etiqueta="Nombre" name="nombre" autoComplete="off" defaultValue={estado.valores?.nombre} error={estado.campos?.nombre} required />
      <Campo etiqueta="Correo" name="email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" defaultValue={estado.valores?.email} error={estado.campos?.email} required />
      <Campo
        etiqueta={`Contraseña temporal (mín. ${LARGO_MINIMO_CLAVE} caracteres)`}
        name="password"
        type="text"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        error={estado.campos?.password}
        required
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="rol" className="text-sm font-medium text-slate-700 dark:text-slate-200">Rol</label>
        {/* key: sin esto, el reinicio tras un error borra el rol elegido. */}
        <select
          key={estado.valores?.rol}
          id="rol"
          name="rol"
          defaultValue={estado.valores?.rol ?? ""}
          required
          className="h-12 rounded-lg border border-borde-control bg-superficie px-3 text-base text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="" disabled>Elige un rol…</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{ETIQUETA_ROL[r]}</option>
          ))}
        </select>
        {estado.campos?.rol ? <p className="text-sm text-red-600 dark:text-red-400">{estado.campos.rol}</p> : null}
      </div>

      {estado.error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 lg:col-span-2 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{estado.error}</p>
      ) : null}
      {estado.exito ? (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 lg:col-span-2 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{estado.exito}</p>
      ) : null}

      <Boton type="submit" disabled={pendiente} className="lg:col-span-2 lg:min-w-72 lg:justify-self-start">{pendiente ? "Creando…" : "Crear usuario"}</Boton>
    </form>
  );
}
