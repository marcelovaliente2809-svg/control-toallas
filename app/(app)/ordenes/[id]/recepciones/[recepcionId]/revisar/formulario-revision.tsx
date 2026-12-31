"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";
import { Dato } from "@/components/Dato";
import { ACCION, CONTROL, ENLACE_BOTON_PRIMARIO, ETIQUETA, TARJETA } from "@/components/estilos";
import { Reiniciable } from "@/components/Reiniciable";
import { formatoMoneda } from "@/lib/dominio/formato";
import {
  AVISO_NOTA,
  diferenciaDeCosto,
  ETIQUETA_RESULTADO,
  RESULTADOS_REVISION,
  type ResultadoRevision,
} from "@/lib/dominio/ordenes";
import { costo } from "@/lib/validacion/movimientos";
import { esquemaRevision, type DatosRevision } from "@/lib/validacion/ordenes";
import { revisarRecepcion } from "../../../../actions";

type Props = {
  ordenId: string;
  recepcionId: string;
  lineas: { id: string; nombre: string; cantidad: number; deLaOrden: number; vigente: number }[];
};

export function FormularioRevision(props: Props) {
  return <Reiniciable>{(reiniciar) => <Pasos {...props} reiniciar={reiniciar} />}</Reiniciable>;
}

const subir = () => window.scrollTo({ top: 0 });

type Cambio = { id: string; nombre: string; cantidad: number; vigente: number; facturado: number };
type Resumen = { datos: DatosRevision; resultado: ResultadoRevision; cambios: Cambio[] };

function Pasos({ ordenId, recepcionId, lineas, reiniciar }: Props & { reiniciar: () => void }) {
  // Lo que se confirma queda fijo: al guardar, los costos vigentes de la pantalla cambian.
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [resultado, setResultado] = useState<ResultadoRevision | "">("");
  const [nota, setNota] = useState("");
  const [otroCosto, setOtroCosto] = useState(false);
  const [facturados, setFacturados] = useState<Record<string, string>>({});
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function revisar(evento: React.FormEvent) {
    evento.preventDefault();
    const escritos = otroCosto ? lineas.filter((l) => (facturados[l.id] ?? "").trim()) : [];
    const datos = {
      recepcion_id: recepcionId,
      resultado: resultado as ResultadoRevision,
      nota,
      costos: escritos.map((l) => ({ tipo_toalla_id: l.id, costo_unitario: facturados[l.id] })),
      motivo_costo: otroCosto ? motivo : "",
    } satisfies DatosRevision;

    if (otroCosto && escritos.length === 0) return setError("Escribe el costo facturado de al menos un tipo de toalla.");
    const validacion = esquemaRevision.safeParse(datos);
    if (!validacion.success) return setError(validacion.error.issues[0].message);

    const cambios = escritos.map((l) => ({
      id: l.id,
      nombre: l.nombre,
      cantidad: l.cantidad,
      vigente: l.vigente,
      facturado: Number(costo.parse(facturados[l.id])),
    }));
    const igual = cambios.find((c) => c.facturado === c.vigente);
    if (igual) return setError(`El costo de «${igual.nombre}» ya es ese: deja el campo vacío.`);

    setError(null);
    setResumen({ datos, resultado: validacion.data.resultado, cambios });
    subir();
  }

  function confirmar(datos: DatosRevision) {
    setError(null);
    iniciar(async () => {
      try {
        const respuesta = await revisarRecepcion(datos);
        if (respuesta.ok) {
          setGuardado(true);
          subir();
        } else {
          setError(respuesta.error);
        }
      } catch {
        setError("No hubo respuesta. Antes de reintentar, revisa en el historial si ya quedó guardada.");
      }
    });
  }

  if (resumen) {
    const diferencia = diferenciaDeCosto(resumen.cambios);
    return (
      <div className="flex flex-col gap-4">
        {guardado ? <Aviso tipo="exito">Revisión guardada.</Aviso> : null}
        <section aria-label="Resumen" className={TARJETA}>
          <h2 className="mb-3 text-lg font-semibold">{guardado ? "Se registró" : "Revisa antes de guardar"}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <Dato nombre="Resultado" valor={ETIQUETA_RESULTADO[resumen.resultado]} />
            {nota ? <Dato nombre="Nota" valor={nota} /> : null}
            {resumen.cambios.map((c) => (
              <Dato key={c.id} nombre={c.nombre} valor={`${formatoMoneda(c.vigente)} → ${formatoMoneda(c.facturado)}`} />
            ))}
            {resumen.cambios.length > 0 ? (
              <>
                <Dato nombre="Diferencia total" valor={`${diferencia > 0 ? "+" : ""}${formatoMoneda(diferencia)}`} />
                <Dato nombre="Motivo" valor={motivo} />
              </>
            ) : null}
          </dl>
        </section>

        {error ? <Aviso tipo="error">{error}</Aviso> : null}

        {guardado ? (
          <div className="flex flex-col gap-3">
            <Link href={`/ordenes/${ordenId}`} className={ENLACE_BOTON_PRIMARIO}>
              Volver a la orden
            </Link>
            <Boton type="button" variante="secundario" onClick={reiniciar}>
              Hacer otra revisión
            </Boton>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Boton type="button" onClick={() => confirmar(resumen.datos)} disabled={pendiente}>
              {pendiente ? "Guardando…" : "Confirmar y guardar"}
            </Boton>
            <Boton
              type="button"
              variante="secundario"
              disabled={pendiente}
              onClick={() => {
                setError(null);
                setResumen(null);
              }}
            >
              Volver a editar
            </Boton>
          </div>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={revisar} className="flex flex-col gap-5" noValidate>
      <ul className="flex flex-col gap-3">
        {lineas.map((l) => (
          <li key={l.id} className={TARJETA}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{l.nombre}</span>
              <span className="text-xl font-bold tabular-nums">{l.cantidad}</span>
            </p>
            <p className="text-xs text-suave">
              {formatoMoneda(l.deLaOrden)} c/u en la orden
              {l.vigente !== l.deLaOrden ? ` · vigente ${formatoMoneda(l.vigente)}` : ""}
            </p>
            {otroCosto ? (
              <label className="mt-3 flex flex-col gap-1.5">
                <span className={ETIQUETA}>Costo facturado (USD)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-label={`Costo facturado: ${l.nombre}`}
                  placeholder="Sin cambio"
                  value={facturados[l.id] ?? ""}
                  onChange={(e) => setFacturados((f) => ({ ...f, [l.id]: e.target.value }))}
                  className={CONTROL}
                />
              </label>
            ) : null}
          </li>
        ))}
      </ul>

      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={otroCosto} onChange={(e) => setOtroCosto(e.target.checked)} className="size-5 accent-teal-700" />
        <span className={ETIQUETA}>La factura trae otro costo</span>
      </label>
      {otroCosto ? (
        <label className="flex flex-col gap-1.5">
          <span className={ETIQUETA}>Motivo del cambio de costo</span>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} className={CONTROL} />
          <span className="text-xs text-suave">Solo lo ven compras y admin.</span>
        </label>
      ) : null}

      <fieldset>
        <legend className={`mb-1.5 ${ETIQUETA}`}>Resultado</legend>
        <div className="flex gap-2">
          {RESULTADOS_REVISION.map((r) => (
            <label
              key={r}
              className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg border border-borde-control bg-superficie px-2 text-center text-sm font-medium has-checked:border-teal-700 has-checked:bg-teal-700 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-teal-600 dark:border-slate-700"
            >
              <input type="radio" name="resultado" className="sr-only" checked={resultado === r} onChange={() => setResultado(r)} />
              {ETIQUETA_RESULTADO[r]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>{resultado === "con_novedad" ? "¿Cuál es la novedad?" : "Nota (opcional)"}</span>
        <textarea
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={500}
          rows={2}
          className={`${CONTROL} h-auto py-2`}
        />
        <span className="text-xs text-suave">{AVISO_NOTA}</span>
      </label>

      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      <Boton type="submit" className={ACCION}>
        Revisar
      </Boton>
    </form>
  );
}
