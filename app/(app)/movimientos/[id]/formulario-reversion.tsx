"use client";

import { useActionState, useState } from "react";
import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";
import { CONTROL, ETIQUETA, TARJETA } from "@/components/estilos";
import type { EstadoFormulario } from "@/lib/validacion/acceso";
import { revertirMovimiento } from "../actions";

const ESTADO_INICIAL: EstadoFormulario = {};

export function FormularioReversion({ id }: { id: string }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, pendiente] = useActionState(revertirMovimiento, ESTADO_INICIAL);

  if (!abierto) {
    return (
      <Boton type="button" variante="secundario" onClick={() => setAbierto(true)}>
        Revertir
      </Boton>
    );
  }

  return (
    <form action={accion} className={`flex flex-col gap-3 ${TARJETA}`}>
      <p className="text-sm">
        Se creará el movimiento contrario, con fecha de ahora. El original no se borra y no se podrá deshacer la reversión.
      </p>
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Motivo</span>
        <input name="motivo" defaultValue={estado.valores?.motivo} required minLength={3} maxLength={300} className={CONTROL} />
      </label>
      {estado.error ? <Aviso tipo="error">{estado.error}</Aviso> : null}
      <Boton type="submit" variante="peligro" disabled={pendiente}>
        {pendiente ? "Revirtiendo…" : "Confirmar reversión"}
      </Boton>
      <Boton type="button" variante="secundario" disabled={pendiente} onClick={() => setAbierto(false)}>
        Cancelar
      </Boton>
    </form>
  );
}
