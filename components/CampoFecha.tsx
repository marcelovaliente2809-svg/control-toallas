"use client";

import { useState } from "react";
import { Boton } from "@/components/Boton";
import { CONTROL, ETIQUETA } from "@/components/estilos";
import { aCampoFechaHora } from "@/lib/dominio/fechas";

type Props = {
  /** "" = ahora (la hora la pone la base al guardar) */
  valor: string;
  onCambiar: (valor: string) => void;
  /** Valor de datetime-local; null = sin límite. */
  minima: string | null;
};

/** Fecha y hora de Panamá. Por defecto "Ahora". */
export function CampoFecha({ valor, onCambiar, minima }: Props) {
  const [maxima, setMaxima] = useState("");

  return (
    <div className="flex flex-col gap-1.5">
      <span className={ETIQUETA}>Fecha</span>
      {valor ? (
        <>
          <input
            type="datetime-local"
            aria-label="Fecha y hora (Panamá)"
            value={valor}
            min={minima ?? undefined}
            max={maxima}
            onChange={(e) => onCambiar(e.target.value)}
            className={CONTROL}
          />
          <Boton type="button" variante="secundario" onClick={() => onCambiar("")}>
            Usar la hora actual
          </Boton>
        </>
      ) : (
        <Boton
          type="button"
          variante="secundario"
          onClick={() => {
            const ahora = aCampoFechaHora(new Date());
            setMaxima(ahora);
            onCambiar(ahora);
          }}
        >
          Ahora · cambiar
        </Boton>
      )}
    </div>
  );
}
