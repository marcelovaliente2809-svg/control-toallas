"use client";

import { useActionState, useState } from "react";
import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";
import { CONTROL, ETIQUETA, TARJETA } from "@/components/estilos";
import { AVISO_NOTA } from "@/lib/dominio/ordenes";
import type { EstadoFormulario } from "@/lib/validacion/acceso";
import { cerrarPendiente } from "../actions";

const ESTADO_INICIAL: EstadoFormulario = {};

type Props = {
  ordenId: string;
  pendientes: { id: string; nombre: string; pendiente: number }[];
  /** Sin nada recibido, cerrar todo es cancelar la orden. */
  nadaRecibido: boolean;
};

export function FormularioCierre({ ordenId, pendientes, nadaRecibido }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, pendiente] = useActionState(cerrarPendiente, ESTADO_INICIAL);

  if (pendientes.length === 0) {
    return estado.exito ? <Aviso tipo="exito">{estado.exito}</Aviso> : null;
  }

  const titulo = nadaRecibido ? "Cancelar pedido" : "Cerrar lo pendiente";
  const total = pendientes.reduce((s, p) => s + p.pendiente, 0);

  if (!abierto) {
    return (
      <div className="flex flex-col gap-3">
        {estado.exito ? <Aviso tipo="exito">{estado.exito}</Aviso> : null}
        <Boton type="button" variante="secundario" onClick={() => setAbierto(true)}>
          {titulo}
        </Boton>
      </div>
    );
  }

  return (
    <form action={accion} className={`flex flex-col gap-3 ${TARJETA}`}>
      <p className="text-sm">Lo que se cierre ya no se podrá recibir en esta orden, y no se puede deshacer.</p>
      <input type="hidden" name="orden_id" value={ordenId} />
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>¿Qué se cierra?</span>
        {/* key: React 19 reinicia el formulario tras la acción; así conserva lo elegido */}
        <select key={estado.valores?.tipo_toalla_id ?? ""} name="tipo_toalla_id" defaultValue={estado.valores?.tipo_toalla_id ?? ""} className={CONTROL}>
          <option value="">Todo lo pendiente ({total})</option>
          {pendientes.map((p) => (
            <option key={p.id} value={p.id}>
              Solo {p.nombre} ({p.pendiente})
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Motivo</span>
        <input name="motivo" defaultValue={estado.valores?.motivo} required minLength={3} maxLength={300} className={CONTROL} />
        <span className="text-xs text-slate-500">{AVISO_NOTA}</span>
      </label>
      {estado.error ? <Aviso tipo="error">{estado.error}</Aviso> : null}
      <Boton type="submit" variante="peligro" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Confirmar"}
      </Boton>
      <Boton type="button" variante="secundario" disabled={pendiente} onClick={() => setAbierto(false)}>
        Volver
      </Boton>
    </form>
  );
}
