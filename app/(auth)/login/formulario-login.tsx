"use client";

import { useActionState } from "react";
import { iniciarSesion } from "@/lib/auth/acciones";
import type { EstadoFormulario } from "@/lib/validacion/acceso";
import { Boton } from "@/components/Boton";
import { Campo } from "@/components/Campo";

const ESTADO_INICIAL: EstadoFormulario = {};

export function FormularioLogin() {
  const [estado, accion, pendiente] = useActionState(iniciarSesion, ESTADO_INICIAL);

  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      <Campo
        etiqueta="Correo"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        defaultValue={estado.valores?.email}
        error={estado.campos?.email}
        required
      />
      <Campo
        etiqueta="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
        error={estado.campos?.password}
        required
      />
      {estado.error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {estado.error}
        </p>
      ) : null}
      <Boton type="submit" disabled={pendiente}>
        {pendiente ? "Entrando…" : "Entrar"}
      </Boton>
    </form>
  );
}
