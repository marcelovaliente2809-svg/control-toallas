"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";
import { CampoFecha } from "@/components/CampoFecha";
import { Dato } from "@/components/Dato";
import { ACCION, ANGOSTO, CAMPOS, CONTROL, ENLACE_BOTON, ETIQUETA, REJILLA, TARJETA } from "@/components/estilos";
import { Reiniciable } from "@/components/Reiniciable";
import { SelectorCantidad } from "@/components/SelectorCantidad";
import { desdeCampoFechaHora } from "@/lib/dominio/fechas";
import { formatoFechaHora } from "@/lib/dominio/formato";
import {
  esBajaOPerdida,
  ETIQUETA_TIPO,
  ETIQUETA_UBICACION,
  LUGAR_UBICACION,
  RUTA_TIPO,
  type TipoRegistrable,
  type Ubicacion,
} from "@/lib/dominio/movimientos";
import { type Cantidades } from "@/lib/dominio/saldos";
import { esquemaLote, LARGO_HABITACION, type DatosLote } from "@/lib/validacion/movimientos";
import { registrarLote } from "../actions";

type Props = {
  tipo: TipoRegistrable;
  toallas: { id: string; nombre: string; saldos: Cantidades }[];
  /** Más de uno: la persona elige (baja y pérdida). */
  origenes: readonly Ubicacion[];
  causas: { id: string; nombre: string; requiere_habitacion: boolean }[];
  fechaMinima: string | null;
};

export function FormularioLote(props: Props) {
  return <Reiniciable>{(reiniciar) => <Pasos {...props} reiniciar={reiniciar} />}</Reiniciable>;
}

const subir = () => window.scrollTo({ top: 0 });

function Pasos({ tipo, toallas, origenes, causas, fechaMinima, reiniciar }: Props & { reiniciar: () => void }) {
  const [paso, setPaso] = useState<"editar" | "confirmar" | "listo">("editar");
  const [origen, setOrigen] = useState<Ubicacion | "">(origenes.length === 1 ? origenes[0] : "");
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [causa, setCausa] = useState("");
  const [habitacion, setHabitacion] = useState("");
  const [nota, setNota] = useState("");
  // "" = ahora (la hora la pone la base al guardar)
  const [fecha, setFecha] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const elegidas = toallas
    .map((t) => ({ ...t, cantidad: Number(cantidades[t.id] ?? 0) }))
    .filter((t) => t.cantidad > 0);
  const disponible = (t: { saldos: Cantidades }) => (origen ? t.saldos[origen] : null);
  const excedida = (t: { saldos: Cantidades; cantidad: number }) => {
    const hay = disponible(t);
    return hay !== null && t.cantidad > hay;
  };

  const pideHabitacion = causas.find((c) => c.id === causa)?.requiere_habitacion ?? false;

  const datos = (): DatosLote => ({
    tipo,
    lineas: elegidas.map((t) => ({ tipo_toalla_id: t.id, cantidad: t.cantidad })),
    fecha,
    causa_id: causa || undefined,
    // Si se cambió a una causa que no la pide, lo escrito no se manda.
    habitacion: pideHabitacion ? habitacion : undefined,
    origen: esBajaOPerdida(tipo) ? origen || undefined : undefined,
    nota,
  });

  function revisar(evento: React.FormEvent) {
    evento.preventDefault();
    const resultado = esquemaLote.safeParse(datos());
    if (!resultado.success) return setError(resultado.error.issues[0].message);
    if (pideHabitacion && !habitacion.trim()) return setError("Escribe el número de habitación");
    const sinSaldo = elegidas.find(excedida);
    if (sinSaldo) {
      return setError(
        `No hay suficientes «${sinSaldo.nombre}»: hay ${disponible(sinSaldo)}. Registra primero lo que falta o haz un conteo.`,
      );
    }
    setError(null);
    setPaso("confirmar");
    subir();
  }

  function confirmar() {
    setError(null);
    iniciar(async () => {
      try {
        const resultado = await registrarLote(datos());
        if (resultado.ok) {
          setPaso("listo");
          subir();
        } else {
          setError(resultado.error);
        }
      } catch {
        // Sin respuesta no se sabe si llegó a guardarse: avisar antes de repetir.
        setError("No hubo respuesta. Antes de reintentar, revisa en Movimientos si ya quedó registrado.");
      }
    });
  }

  const ruta = RUTA_TIPO[tipo];
  const desde = esBajaOPerdida(tipo) ? origen || null : ruta.origen;
  const textoRuta = `${desde ? ETIQUETA_UBICACION[desde] : "—"} → ${ruta.destino ? ETIQUETA_UBICACION[ruta.destino] : "Fuera del inventario"}`;

  if (paso !== "editar") {
    const isoFecha = fecha ? desdeCampoFechaHora(fecha) : null;
    return (
      <div className={`flex flex-col gap-4 ${ANGOSTO}`}>
        {paso === "listo" ? <Aviso tipo="exito">{ETIQUETA_TIPO[tipo]}: registro guardado.</Aviso> : null}
        <section aria-label="Resumen" className={TARJETA}>
          <h2 className="mb-1 text-lg font-semibold">{paso === "listo" ? "Se registró" : "Revisa antes de guardar"}</h2>
          <p className="mb-3 text-sm text-suave dark:text-slate-400">{textoRuta}</p>
          <ul className="divide-y divide-borde dark:divide-slate-800">
            {elegidas.map((t) => (
              <li key={t.id} className="flex items-baseline justify-between gap-3 py-2">
                <span>{t.nombre}</span>
                <span className="text-xl font-bold tabular-nums">{t.cantidad}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {causa ? <Dato nombre="Causa" valor={causas.find((c) => c.id === causa)?.nombre ?? ""} /> : null}
            {pideHabitacion ? <Dato nombre="Habitación" valor={habitacion.trim()} /> : null}
            <Dato nombre="Fecha" valor={isoFecha ? formatoFechaHora(isoFecha) : "Ahora"} />
            {nota ? <Dato nombre="Nota" valor={nota} /> : null}
          </dl>
        </section>

        {error ? <Aviso tipo="error">{error}</Aviso> : null}

        {paso === "confirmar" ? (
          <div className="flex flex-col gap-3">
            <Boton type="button" onClick={confirmar} disabled={pendiente}>
              {pendiente ? "Guardando…" : "Confirmar y guardar"}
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
        ) : (
          <div className="flex flex-col gap-3">
            <Boton type="button" onClick={reiniciar}>
              Registrar otro
            </Boton>
            <Link href="/movimientos" className={ENLACE_BOTON}>
              Ver movimientos
            </Link>
            <Link href="/" className={ENLACE_BOTON}>
              Ir al inicio
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={revisar} className="flex flex-col gap-5" noValidate>
      {esBajaOPerdida(tipo) ? (
        <div className={CAMPOS}>
          <fieldset>
            <legend className={`mb-1.5 ${ETIQUETA}`}>¿De dónde salen?</legend>
            <div className="flex gap-2">
              {origenes.map((u) => (
                <label
                  key={u}
                  className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg border border-borde-control bg-superficie px-2 text-center text-sm font-medium has-checked:border-teal-700 has-checked:bg-teal-700 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-teal-600 dark:border-slate-700"
                >
                  <input
                    type="radio"
                    name="origen"
                    className="sr-only"
                    checked={origen === u}
                    onChange={() => setOrigen(u)}
                  />
                  {ETIQUETA_UBICACION[u]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1.5">
            <span className={ETIQUETA}>Causa</span>
            <select value={causa} onChange={(e) => setCausa(e.target.value)} className={CONTROL}>
              <option value="">Elige una causa…</option>
              {causas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
          {pideHabitacion ? (
            <label className="flex flex-col gap-1.5">
              <span className={ETIQUETA}>Habitación</span>
              <input
                name="habitacion"
                value={habitacion}
                onChange={(e) => setHabitacion(e.target.value)}
                maxLength={LARGO_HABITACION}
                autoComplete="off"
                required
                className={CONTROL}
              />
            </label>
          ) : null}
          {causas.length === 0 ? <Aviso tipo="alerta">No hay causas activas. Pide al admin que agregue una.</Aviso> : null}
        </div>
      ) : null}

      {toallas.length === 0 ? (
        <Aviso tipo="alerta">No hay tipos de toalla activos. Pide al admin que active uno.</Aviso>
      ) : (
        <ul className={REJILLA}>
          {toallas.map((t) => {
            const hay = disponible(t);
            const cantidad = Number(cantidades[t.id] ?? 0);
            const falta = excedida({ saldos: t.saldos, cantidad });
            return (
              <li key={t.id} className={TARJETA}>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <label htmlFor={`cantidad-${t.id}`} className="font-semibold">
                    {t.nombre}
                  </label>
                  {hay !== null && origen ? (
                    <span className={`text-xs ${falta ? "font-semibold text-red-600 dark:text-red-400" : "text-suave"}`}>
                      Hay {hay} en {LUGAR_UBICACION[origen]}
                    </span>
                  ) : null}
                </div>
                <SelectorCantidad
                  id={`cantidad-${t.id}`}
                  nombre={t.nombre}
                  valor={cantidades[t.id] ?? ""}
                  onCambiar={(v) => setCantidades((c) => ({ ...c, [t.id]: v }))}
                  invalido={falta}
                />
              </li>
            );
          })}
        </ul>
      )}

      <div className={CAMPOS}>
      <CampoFecha valor={fecha} onCambiar={setFecha} minima={fechaMinima} />

      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Nota (opcional)</span>
        <textarea
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={500}
          rows={2}
          className={`${CONTROL} h-auto py-2`}
        />
      </label>
      </div>

      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      <Boton type="submit" disabled={toallas.length === 0} className={ACCION}>
        Revisar
      </Boton>
    </form>
  );
}
