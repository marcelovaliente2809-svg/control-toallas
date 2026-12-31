"use client";

import { Fragment, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

/**
 * Next conserva las pantallas al navegar. La clave reinicia el formulario en cada
 * visita nueva, para que nadie confirme dos veces un registro anterior.
 * `reiniciar` sirve para "registrar otro" sin salir de la pantalla.
 */
export function Reiniciable({ children }: { children: (reiniciar: () => void) => ReactNode }) {
  const { bfcacheId } = useRouter();
  const [intento, setIntento] = useState(0);
  return <Fragment key={`${bfcacheId}-${intento}`}>{children(() => setIntento((n) => n + 1))}</Fragment>;
}
