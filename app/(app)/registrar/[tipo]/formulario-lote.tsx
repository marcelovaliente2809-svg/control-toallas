"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";
import { CONTROL, ENLACE_BOTON, ETIQUETA, TARJETA } from "@/components/estilos";
import { aCampoFechaHora, desdeCampoFechaHora } from "@/lib/dominio/fechas";
import { formatoFechaHora, formatoMoneda } from "@/lib/dominio/formato";
import {
  esBajaOPerdida,
  ETIQUETA_TIPO,
  ETIQUETA_UBICACION,
  RUTA_TIPO,
  type TipoRegistrable,
  type Ubicacion,
} from "@/lib/dominio/movimientos";
import { monto, type Cantidades } from "@/lib/dominio/saldos";
import { CANTIDAD_MAXIMA, costo, esquemaLote, type DatosLote } from "@/lib/validacion/movimientos";
import { registrarLote } from "../actions";

type Props = {
  tipo: TipoRegistrable;
  toallas: { id: string; nombre: string; saldos: Cantidades }[];
  /** Vacío en compras. Más de uno: la persona elige (baja y pérdida). */
  origenes: readonly Ubicacion[];
  causas: { id: string; nombre: string }[];
  fechaMinima: string | null;
};

export function FormularioLote(props: Props) {
  // Next conserva las pantallas al navegar. La clave reinicia el formulario en cada
  // visita nueva, para que nadie confirme dos veces un registro anterior.
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario(props: Props) {
  const [intento, setIntento] = useState(0);
  return <Pasos key={intento} {...props} reiniciar={() => setIntento((n) => n + 1)} />;
}

const subir = () => window.scrollTo({ top: 0 });

function Pasos({ tipo, toallas, origenes, causas, fechaMinima, reiniciar }: Props & { reiniciar: () => void }) {
  const [paso, setPaso] = useState<"editar" | "confirmar" | "listo">("editar");
  const [origen, setOrigen] = useState<Ubicacion | "">(origenes.length === 1 ? origenes[0] : "");
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [costos, setCostos] = useState<Record<string, string>>({});
  const [causa, setCausa] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [documento, setDocumento] = useState("");
  const [nota, setNota] = useState("");
  // "" = ahora (la hora la pone la base al guardar)
  const [fecha, setFecha] = useState("");
  const [fechaMaxima, setFechaMaxima] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const conCosto = tipo === "compra";
  const elegidas = toallas
    .map((t) => ({ ...t, cantidad: Number(cantidades[t.id] ?? 0) }))
    .filter((t) => t.cantidad > 0);
  const disponible = (t: { saldos: Cantidades }) => (origen ? t.saldos[origen] : null);
  const excedida = (t: { saldos: Cantidades; cantidad: number }) => {
    const hay = disponible(t);
    return hay !== null && t.cantidad > hay;
  };

  const costoNumero = (id: string) => {
    const r = costo.safeParse(costos[id] ?? "");
    return r.success ? Number(r.data) : null;
  };
  const totalCompra = elegidas.reduce((s, t) => s + Math.round(monto(t.cantidad, costoNumero(t.id) ?? 0) * 100), 0) / 100;

  const datos = (): DatosLote => ({
    tipo,
    lineas: elegidas.map((t) => ({
      tipo_toalla_id: t.id,
      cantidad: t.cantidad,
      costo_unitario: conCosto ? (costos[t.id] ?? "") : undefined,
    })),
    fecha,
    causa_id: causa || undefined,
    origen: esBajaOPerdida(tipo) ? origen || undefined : undefined,
    proveedor: conCosto ? proveedor : undefined,
    documento_ref: conCosto ? documento : undefined,
    nota,
  });

  function revisar(evento: React.FormEvent) {
    evento.preventDefault();
    const resultado = esquemaLote.safeParse(datos());
    if (!resultado.success) return setError(resultado.error.issues[0].message);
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
  const textoRuta = `${desde ? ETIQUETA_UBICACION[desde] : "Proveedor"} → ${ruta.destino ? ETIQUETA_UBICACION[ruta.destino] : "Fuera del inventario"}`;

  if (paso !== "editar") {
    const isoFecha = fecha ? desdeCampoFechaHora(fecha) : null;
    return (
      <div className="flex flex-col gap-4">
        {paso === "listo" ? <Aviso tipo="exito">{ETIQUETA_TIPO[tipo]}: registro guardado.</Aviso> : null}
        <section aria-label="Resumen" className={TARJETA}>
          <h2 className="mb-1 text-lg font-semibold">{paso === "listo" ? "Se registró" : "Revisa antes de guardar"}</h2>
          <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">{textoRuta}</p>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {elegidas.map((t) => (
              <li key={t.id} className="flex items-baseline justify-between gap-3 py-2">
                <span>
                  {t.nombre}
                  {conCosto ? (
                    <span className="block text-xs text-slate-500">
                      {formatoMoneda(costoNumero(t.id) ?? 0)} c/u · {formatoMoneda(monto(t.cantidad, costoNumero(t.id) ?? 0))}
                    </span>
                  ) : null}
                </span>
                <span className="text-xl font-bold tabular-nums">{t.cantidad}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {conCosto ? <Dato nombre="Total" valor={formatoMoneda(totalCompra)} /> : null}
            {causa ? <Dato nombre="Causa" valor={causas.find((c) => c.id === causa)?.nombre ?? ""} /> : null}
            {proveedor ? <Dato nombre="Proveedor" valor={proveedor} /> : null}
            {documento ? <Dato nombre="Documento" valor={documento} /> : null}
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
        <>
          <fieldset>
            <legend className={`mb-1.5 ${ETIQUETA}`}>¿De dónde salen?</legend>
            <div className="flex gap-2">
              {origenes.map((u) => (
                <label
                  key={u}
                  className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-2 text-center text-sm font-medium has-checked:border-teal-700 has-checked:bg-teal-700 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-teal-600 dark:border-slate-700"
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
          {causas.length === 0 ? <Aviso tipo="alerta">No hay causas activas. Pide al admin que agregue una.</Aviso> : null}
        </>
      ) : null}

      {toallas.length === 0 ? (
        <Aviso tipo="alerta">No hay tipos de toalla activos. Pide al admin que active uno.</Aviso>
      ) : (
        <ul className="flex flex-col gap-3">
          {toallas.map((t) => {
            const hay = disponible(t);
            const cantidad = Number(cantidades[t.id] ?? 0);
            const falta = excedida({ saldos: t.saldos, cantidad });
            const poner = (n: number) =>
              setCantidades((c) => ({ ...c, [t.id]: n > 0 ? String(Math.min(n, CANTIDAD_MAXIMA)) : "" }));
            return (
              <li key={t.id} className={TARJETA}>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <label htmlFor={`cantidad-${t.id}`} className="font-semibold">
                    {t.nombre}
                  </label>
                  {hay !== null && origen ? (
                    <span className={`text-xs ${falta ? "font-semibold text-red-600 dark:text-red-400" : "text-slate-500"}`}>
                      Hay {hay} en {ETIQUETA_UBICACION[origen].toLowerCase()}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <BotonPaso etiqueta={`Quitar una: ${t.nombre}`} onClick={() => poner(cantidad - 1)} disabled={cantidad === 0}>
                    −
                  </BotonPaso>
                  <input
                    id={`cantidad-${t.id}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="0"
                    value={cantidades[t.id] ?? ""}
                    onChange={(e) => poner(Number(e.target.value.replace(/\D/g, "")))}
                    className={`${CONTROL} text-center text-xl font-bold tabular-nums ${falta ? "border-red-500 dark:border-red-500" : ""}`}
                  />
                  <BotonPaso etiqueta={`Agregar una: ${t.nombre}`} onClick={() => poner(cantidad + 1)}>
                    +
                  </BotonPaso>
                </div>
                {conCosto && cantidad > 0 ? (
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
            );
          })}
        </ul>
      )}

      {conCosto ? (
        <>
          {elegidas.length > 0 ? (
            <p className="text-right text-sm font-semibold">Total: {formatoMoneda(totalCompra)}</p>
          ) : null}
          <label className="flex flex-col gap-1.5">
            <span className={ETIQUETA}>Proveedor (opcional)</span>
            <input value={proveedor} onChange={(e) => setProveedor(e.target.value)} maxLength={120} className={CONTROL} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={ETIQUETA}>N° de factura o guía (opcional)</span>
            <input value={documento} onChange={(e) => setDocumento(e.target.value)} maxLength={60} className={CONTROL} />
          </label>
        </>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Fecha</span>
        {fecha ? (
          <>
            <input
              type="datetime-local"
              aria-label="Fecha y hora (Panamá)"
              value={fecha}
              min={fechaMinima ?? undefined}
              max={fechaMaxima}
              onChange={(e) => setFecha(e.target.value)}
              className={CONTROL}
            />
            <Boton type="button" variante="secundario" onClick={() => setFecha("")}>
              Usar la hora actual
            </Boton>
          </>
        ) : (
          <Boton
            type="button"
            variante="secundario"
            onClick={() => {
              const ahora = aCampoFechaHora(new Date());
              setFechaMaxima(ahora);
              setFecha(ahora);
            }}
          >
            Ahora · cambiar
          </Boton>
        )}
      </div>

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

      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      <Boton type="submit" disabled={toallas.length === 0}>
        Revisar
      </Boton>
    </form>
  );
}

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <>
      <dt className="text-slate-500">{nombre}</dt>
      <dd className="min-w-0 break-words text-right">{valor}</dd>
    </>
  );
}

function BotonPaso({ etiqueta, children, ...resto }: React.ButtonHTMLAttributes<HTMLButtonElement> & { etiqueta: string }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      className="size-12 shrink-0 rounded-lg border border-slate-300 text-2xl font-semibold select-none active:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:active:bg-slate-800"
      {...resto}
    >
      {children}
    </button>
  );
}
