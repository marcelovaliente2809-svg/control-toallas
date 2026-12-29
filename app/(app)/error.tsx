"use client";

import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";

export default function ErrorDeLaApp({ retry }: { error: Error; retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <Aviso tipo="error">No se pudo cargar esta pantalla. Revisa tu conexión y vuelve a intentar.</Aviso>
      <Boton type="button" variante="secundario" onClick={() => retry()}>
        Reintentar
      </Boton>
    </div>
  );
}
