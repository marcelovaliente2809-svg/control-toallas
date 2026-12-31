"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";
import { CampoFecha } from "@/components/CampoFecha";
import { Dato } from "@/components/Dato";
import { ACCION, ANGOSTO, CAMPOS, CONTROL, ENLACE_BOTON, ENLACE_BOTON_PRIMARIO, ETIQUETA, REJILLA, TARJETA } from "@/components/estilos";
import { Reiniciable } from "@/components/Reiniciable";
import { SelectorCantidad } from "@/components/SelectorCantidad";
import { desdeCampoFechaHora } from "@/lib/dominio/fechas";
import { formatoFechaHora } from "@/lib/dominio/formato";
import { esquemaRecepcion, type DatosRecepcion } from "@/lib/validacion/ordenes";
import { registrarRecepcion } from "../../actions";

type Props = {
  ordenId: string;
  toallas: { id: string; nombre: string; pendiente: number }[];
  fechaMinima: string;
};

export function FormularioRecepcion(props: Props) {
  return <Reiniciable>{() => <Pasos {...props} />}</Reiniciable>;
}

const subir = () => window.scrollTo({ top: 0 });

type Resumen = { datos: DatosRecepcion; lineas: { id: string; nombre: string; cantidad: number; quedan: number }[] };

function Pasos({ ordenId, toallas, fechaMinima }: Props) {
  // Lo que se confirma queda fijo: al guardar, el pendiente de la pantalla cambia.
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [guardado, setGuardado] = useState(false);
  // Empieza vacío a propósito: hay que contar lo que llegó.
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [documento, setDocumento] = useState("");
  const [nota, setNota] = useState("");
  const [fecha, setFecha] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const abiertas = toallas.filter((t) => t.pendiente > 0);

  function revisar(evento: React.FormEvent) {
    evento.preventDefault();
    const elegidas = abiertas
      .map((t) => ({ ...t, cantidad: Number(cantidades[t.id] ?? 0) }))
      .filter((t) => t.cantidad > 0);
    const datos: DatosRecepcion = {
      orden_id: ordenId,
      lineas: elegidas.map((t) => ({ tipo_toalla_id: t.id, cantidad: t.cantidad })),
      fecha,
      documento_ref: documento,
      nota,
    };
    const resultado = esquemaRecepcion.safeParse(datos);
    if (!resultado.success) return setError(resultado.error.issues[0].message);
    const excedida = elegidas.find((t) => t.cantidad > t.pendiente);
    if (excedida) {
      return setError(
        `De «${excedida.nombre}» quedan ${excedida.pendiente} pendientes. Registra solo eso y anota el sobrante en la nota.`,
      );
    }
    setError(null);
    setResumen({
      datos,
      lineas: elegidas.map((t) => ({ id: t.id, nombre: t.nombre, cantidad: t.cantidad, quedan: t.pendiente - t.cantidad })),
    });
    subir();
  }

  function confirmar(datos: DatosRecepcion) {
    setError(null);
    iniciar(async () => {
      try {
        const resultado = await registrarRecepcion(datos);
        if (resultado.ok) {
          setGuardado(true);
          subir();
        } else {
          setError(resultado.error);
        }
      } catch {
        setError("No hubo respuesta. Antes de reintentar, revisa en la orden si ya quedó registrado.");
      }
    });
  }

  if (resumen) {
    const isoFecha = fecha ? desdeCampoFechaHora(fecha) : null;
    return (
      <div className={`flex flex-col gap-4 ${ANGOSTO}`}>
        {guardado ? <Aviso tipo="exito">Recepción guardada. Las toallas ya están en bodega.</Aviso> : null}
        <section aria-label="Resumen" className={TARJETA}>
          <h2 className="mb-1 text-lg font-semibold">{guardado ? "Se recibió" : "Revisa antes de guardar"}</h2>
          <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Proveedor → Bodega</p>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {resumen.lineas.map((l) => (
              <li key={l.id} className="flex items-baseline justify-between gap-3 py-2">
                <span>
                  {l.nombre}
                  <span className="block text-xs text-slate-500">
                    {l.quedan > 0 ? `Quedan ${l.quedan} pendientes` : "Completa lo pedido"}
                  </span>
                </span>
                <span className="text-xl font-bold tabular-nums">{l.cantidad}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <Dato nombre="Fecha" valor={isoFecha ? formatoFechaHora(isoFecha) : "Ahora"} />
            {documento ? <Dato nombre="Guía" valor={documento} /> : null}
            {nota ? <Dato nombre="Nota" valor={nota} /> : null}
          </dl>
        </section>

        {error ? <Aviso tipo="error">{error}</Aviso> : null}

        {guardado ? (
          <div className="flex flex-col gap-3">
            <Link href={`/ordenes/${ordenId}`} className={ENLACE_BOTON_PRIMARIO}>
              Ver la orden
            </Link>
            <Link href="/" className={ENLACE_BOTON}>
              Ir al inicio
            </Link>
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

  if (abiertas.length === 0) {
    return <Aviso tipo="alerta">Esta orden ya no tiene nada pendiente por recibir.</Aviso>;
  }

  return (
    <form onSubmit={revisar} className="flex flex-col gap-5" noValidate>
      <ul className={REJILLA}>
        {abiertas.map((t) => {
          const excede = Number(cantidades[t.id] ?? 0) > t.pendiente;
          return (
            <li key={t.id} className={TARJETA}>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <label htmlFor={`cantidad-${t.id}`} className="font-semibold">
                  {t.nombre}
                </label>
                <span className={`text-xs ${excede ? "font-semibold text-red-600 dark:text-red-400" : "text-slate-500"}`}>
                  Pendientes: {t.pendiente}
                </span>
              </div>
              <SelectorCantidad
                id={`cantidad-${t.id}`}
                nombre={t.nombre}
                valor={cantidades[t.id] ?? ""}
                onCambiar={(v) => setCantidades((c) => ({ ...c, [t.id]: v }))}
                invalido={excede}
              />
            </li>
          );
        })}
      </ul>

      <div className={CAMPOS}>
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>N° de guía o remito (opcional)</span>
        <input value={documento} onChange={(e) => setDocumento(e.target.value)} maxLength={60} className={CONTROL} />
      </label>

      <CampoFecha valor={fecha} onCambiar={setFecha} minima={fechaMinima} />

      <label className="flex flex-col gap-1.5 lg:col-span-2">
        <span className={ETIQUETA}>Nota (opcional)</span>
        <textarea
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Sobrantes, toallas devueltas, daños…"
          className={`${CONTROL} h-auto py-2`}
        />
      </label>
      </div>

      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      <Boton type="submit" className={ACCION}>
        Revisar
      </Boton>
    </form>
  );
}
