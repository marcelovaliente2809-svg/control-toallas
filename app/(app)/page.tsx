import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccesosRegistro } from "@/components/AccesosRegistro";
import { Cargando } from "@/components/Cargando";
import { REJILLA, TARJETA } from "@/components/estilos";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerCostosPromedio, leerSaldos, leerTipos } from "@/lib/datos/consultas";
import { contarOrdenesPorRecibir, contarRecepcionesPorRevisar, leerEnPedido } from "@/lib/datos/ordenes";
import { formatoMoneda } from "@/lib/dominio/formato";
import { ETIQUETA_UBICACION, UBICACIONES, veCostos } from "@/lib/dominio/movimientos";
import { puedeRecibir, puedeRevisar } from "@/lib/dominio/ordenes";
import { armarTablero, valorizar } from "@/lib/dominio/saldos";

export const metadata: Metadata = { title: "Inicio · Control de toallas" };

const TITULO = "mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500";
const cifra = (n: number) => n.toLocaleString("es-PA");

export default function PaginaInicio() {
  return (
    <Suspense fallback={<Cargando />}>
      <Tablero />
    </Suspense>
  );
}

async function Tablero() {
  const perfil = await requerirPerfil();
  // El saldo nunca se guarda: v_saldos lo calcula desde los movimientos.
  const [tipos, saldos, enPedido, porRecibir, porRevisar] = await Promise.all([
    leerTipos(),
    leerSaldos(),
    leerEnPedido(),
    puedeRecibir(perfil.rol) ? contarOrdenesPorRecibir() : 0,
    puedeRevisar(perfil.rol) ? contarRecepcionesPorRevisar() : 0,
  ]);
  const { renglones, totales, total, totalEnPedido } = armarTablero(tipos, saldos, enPedido);
  const avisos = [
    ...(porRecibir > 0
      ? [{ href: "/ordenes", texto: porRecibir === 1 ? "1 orden por recibir" : `${porRecibir} órdenes por recibir` }]
      : []),
    ...(porRevisar > 0
      ? [
          {
            href: "/ordenes?ver=revisar",
            texto: porRevisar === 1 ? "1 recepción por revisar" : `${porRevisar} recepciones por revisar`,
          },
        ]
      : []),
  ];

  // Los costos ni siquiera se piden para quien no puede verlos.
  const costos = veCostos(perfil.rol) ? await leerCostosPromedio(renglones.map((r) => r.tipo.id)) : null;
  const valor = costos ? valorizar(renglones, costos) : null;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl dark:text-slate-50">Hola, {perfil.nombre}</h1>

      {avisos.length > 0 ? (
        <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {avisos.map((a) => (
            <li key={a.href}>
              <Link
                href={a.href}
                className="flex min-h-11 items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 text-sm font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              >
                {a.texto}
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <section aria-labelledby="titulo-saldos">
        <h2 id="titulo-saldos" className={TITULO}>
          Toallas por ubicación
        </h2>
        <ul className="grid grid-cols-3 gap-2">
          {UBICACIONES.map((u) => (
            <li key={u} className={`text-center ${TARJETA} px-2`}>
              <p className="text-2xl font-bold tabular-nums lg:text-4xl">{cifra(totales[u])}</p>
              <p className="text-xs text-slate-600 lg:text-base dark:text-slate-400">{ETIQUETA_UBICACION[u]}</p>
            </li>
          ))}
        </ul>
        <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">
        <div className={`flex items-center justify-between gap-3 ${TARJETA} py-3`}>
          <p className="text-sm">
            <span className="text-lg font-bold tabular-nums">{cifra(total)}</span> toallas en total
          </p>
          {valor ? (
            <p className="text-right text-sm text-slate-600 dark:text-slate-400">
              Valor <span className="text-lg font-bold text-slate-900 tabular-nums dark:text-slate-50">{formatoMoneda(valor.total)}</span>
            </p>
          ) : null}
        </div>
        <Link
          href="/ordenes"
          className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 px-4 py-3 dark:border-slate-700"
        >
          <span className="text-sm">
            <span className="font-semibold">En pedido</span>
            <span className="block text-xs text-slate-500">Todavía no llega: no suma al total{valor ? " ni al valor" : ""}</span>
          </span>
          <span className="text-2xl font-bold tabular-nums">{cifra(totalEnPedido)}</span>
        </Link>
        </div>
        {valor && valor.sinCosto.length > 0 ? (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
            El valor no incluye {valor.sinCosto.join(", ")}: no tienen costo registrado.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="titulo-registrar">
        <h2 id="titulo-registrar" className={TITULO}>
          Registrar
        </h2>
        <AccesosRegistro rol={perfil.rol} />
      </section>

      <section aria-labelledby="titulo-tipos">
        <h2 id="titulo-tipos" className={TITULO}>
          Por tipo de toalla
        </h2>
        <ul className={REJILLA}>
          {renglones.map(({ tipo, cantidades, total: totalTipo, enPedido: pedido }) => {
            const costo = costos?.get(tipo.id);
            return (
              <li key={tipo.id} className={TARJETA}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-semibold">
                    {tipo.nombre}
                    {tipo.activo ? null : <span className="ml-2 text-xs font-normal text-slate-500">(desactivado)</span>}
                  </p>
                  <p className="text-lg font-bold tabular-nums">{cifra(totalTipo)}</p>
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
                  {UBICACIONES.map((u) => (
                    <div key={u} className="rounded-lg bg-slate-100 py-1.5 dark:bg-slate-800/60">
                      <dt className="text-xs text-slate-600 dark:text-slate-400">{ETIQUETA_UBICACION[u]}</dt>
                      <dd className="font-semibold tabular-nums">{cifra(cantidades[u])}</dd>
                    </div>
                  ))}
                </dl>
                {pedido > 0 ? (
                  <p className="mt-2 text-xs text-sky-700 dark:text-sky-400">En pedido: {cifra(pedido)}</p>
                ) : null}
                {costo !== null && costo !== undefined ? (
                  <p className="mt-2 text-right text-xs text-slate-500">
                    Costo promedio {formatoMoneda(costo)} · Valor {formatoMoneda(valor?.porTipo.get(tipo.id) ?? 0)}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
