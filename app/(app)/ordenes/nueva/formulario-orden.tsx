"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";
import { Dato } from "@/components/Dato";
import { ACCION, ANGOSTO, CAMPOS, CONTROL, ENLACE_BOTON, ENLACE_BOTON_PRIMARIO, ETIQUETA, REJILLA, TARJETA } from "@/components/estilos";
import { Reiniciable } from "@/components/Reiniciable";
import { SelectorCantidad } from "@/components/SelectorCantidad";
import { formatoDia, formatoMoneda } from "@/lib/dominio/formato";
import { AVISO_NOTA } from "@/lib/dominio/ordenes";
import { monto } from "@/lib/dominio/saldos";
import { costo } from "@/lib/validacion/movimientos";
import { esquemaOrden, type DatosOrden } from "@/lib/validacion/ordenes";
import { crearOrden } from "../actions";

type Props = {
  toallas: { id: string; nombre: string }[];
  /** "aaaa-mm-dd" en Panamá */
  hoy: string;
};

export function FormularioOrden(props: Props) {
  return <Reiniciable>{(reiniciar) => <Pasos {...props} reiniciar={reiniciar} />}</Reiniciable>;
}

const subir = () => window.scrollTo({ top: 0 });

function Pasos({ toallas, hoy, reiniciar }: Props & { reiniciar: () => void }) {
  const [paso, setPaso] = useState<"editar" | "confirmar">("editar");
  const [creada, setCreada] = useState<string | null>(null);
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [costos, setCostos] = useState<Record<string, string>>({});
  const [proveedor, setProveedor] = useState("");
  const [documento, setDocumento] = useState("");
  const [nota, setNota] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const elegidas = toallas
    .map((t) => ({ ...t, cantidad: Number(cantidades[t.id] ?? 0) }))
    .filter((t) => t.cantidad > 0);
  const costoNumero = (id: string) => {
    const r = costo.safeParse(costos[id] ?? "");
    return r.success ? Number(r.data) : null;
  };
  const total =
    elegidas.reduce((s, t) => s + Math.round(monto(t.cantidad, costoNumero(t.id) ?? 0) * 100), 0) / 100;

  const datos = (): DatosOrden => ({
    lineas: elegidas.map((t) => ({ tipo_toalla_id: t.id, cantidad: t.cantidad, costo_unitario: costos[t.id] ?? "" })),
    fecha_pedido: fecha,
    proveedor,
    documento_ref: documento,
    nota,
  });

  function revisar(evento: React.FormEvent) {
    evento.preventDefault();
    const sinCosto = elegidas.find((t) => !(costos[t.id] ?? "").trim());
    if (sinCosto) return setError(`Falta el costo unitario de «${sinCosto.nombre}».`);
    const resultado = esquemaOrden.safeParse(datos());
    if (!resultado.success) return setError(resultado.error.issues[0].message);
    setError(null);
    setPaso("confirmar");
    subir();
  }

  function confirmar() {
    setError(null);
    iniciar(async () => {
      try {
        const resultado = await crearOrden(datos());
        if (resultado.ok) {
          setCreada(resultado.id);
          subir();
        } else {
          setError(resultado.error);
        }
      } catch {
        setError("No hubo respuesta. Antes de reintentar, revisa en Órdenes si ya quedó creada.");
      }
    });
  }

  if (paso === "confirmar") {
    return (
      <div className={`flex flex-col gap-4 ${ANGOSTO}`}>
        {creada ? <Aviso tipo="exito">Orden creada. Queda en pedido: todavía no suma a bodega.</Aviso> : null}
        <section aria-label="Resumen" className={TARJETA}>
          <h2 className="mb-3 text-lg font-semibold">{creada ? "Se pidió" : "Revisa antes de guardar"}</h2>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {elegidas.map((t) => (
              <li key={t.id} className="flex items-baseline justify-between gap-3 py-2">
                <span>
                  {t.nombre}
                  <span className="block text-xs text-slate-500">
                    {formatoMoneda(costoNumero(t.id) ?? 0)} c/u · {formatoMoneda(monto(t.cantidad, costoNumero(t.id) ?? 0))}
                  </span>
                </span>
                <span className="text-xl font-bold tabular-nums">{t.cantidad}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <Dato nombre="Total" valor={formatoMoneda(total)} />
            <Dato nombre="Fecha del pedido" valor={formatoDia(fecha || hoy)} />
            {proveedor ? <Dato nombre="Proveedor" valor={proveedor} /> : null}
            {documento ? <Dato nombre="Documento" valor={documento} /> : null}
            {nota ? <Dato nombre="Nota" valor={nota} /> : null}
          </dl>
        </section>

        {error ? <Aviso tipo="error">{error}</Aviso> : null}

        {creada ? (
          <div className="flex flex-col gap-3">
            <Link href={`/ordenes/${creada}`} className={ENLACE_BOTON_PRIMARIO}>
              Ver la orden
            </Link>
            <Boton type="button" variante="secundario" onClick={reiniciar}>
              Crear otra
            </Boton>
            <Link href="/" className={ENLACE_BOTON}>
              Ir al inicio
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Boton type="button" onClick={confirmar} disabled={pendiente}>
              {pendiente ? "Guardando…" : "Confirmar y crear orden"}
            </Boton>
            <Boton
              type="button"
              variante="secundario"
              disabled={pendiente}
              onClick={() => {
                setError(null);
                setPaso("editar");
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
      {toallas.length === 0 ? (
        <Aviso tipo="alerta">No hay tipos de toalla activos. Pide al admin que active uno.</Aviso>
      ) : (
        <ul className={REJILLA}>
          {toallas.map((t) => (
            <li key={t.id} className={TARJETA}>
              <label htmlFor={`cantidad-${t.id}`} className="mb-2 block font-semibold">
                {t.nombre}
              </label>
              <SelectorCantidad
                id={`cantidad-${t.id}`}
                nombre={t.nombre}
                valor={cantidades[t.id] ?? ""}
                onCambiar={(v) => setCantidades((c) => ({ ...c, [t.id]: v }))}
              />
              {Number(cantidades[t.id] ?? 0) > 0 ? (
                <label className="mt-3 flex flex-col gap-1.5">
                  <span className={ETIQUETA}>Costo unitario (USD)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0.00"
                    value={costos[t.id] ?? ""}
                    onChange={(e) => setCostos((c) => ({ ...c, [t.id]: e.target.value }))}
                    className={CONTROL}
                  />
                </label>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {elegidas.length > 0 ? <p className="text-right text-sm font-semibold">Total: {formatoMoneda(total)}</p> : null}

      <div className={CAMPOS}>
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Proveedor (opcional)</span>
        <input value={proveedor} onChange={(e) => setProveedor(e.target.value)} maxLength={120} className={CONTROL} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>N° de orden o cotización (opcional)</span>
        <input value={documento} onChange={(e) => setDocumento(e.target.value)} maxLength={60} className={CONTROL} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Fecha del pedido</span>
        <input type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} className={CONTROL} />
      </label>
      <label className="flex flex-col gap-1.5 lg:col-span-2">
        <span className={ETIQUETA}>Nota (opcional)</span>
        <textarea
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={500}
          rows={2}
          className={`${CONTROL} h-auto py-2`}
        />
        <span className="text-xs text-slate-500">{AVISO_NOTA}</span>
      </label>
      </div>

      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      <Boton type="submit" disabled={toallas.length === 0} className={ACCION}>
        Revisar
      </Boton>
    </form>
  );
}
