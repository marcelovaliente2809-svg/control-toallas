import type { Metadata } from "next";
import { Suspense } from "react";
import { AccesosRegistro } from "@/components/AccesosRegistro";
import { Cargando } from "@/components/Cargando";
import { TARJETA } from "@/components/estilos";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerCostosPromedio, leerSaldos, leerTipos } from "@/lib/datos/consultas";
import { formatoMoneda } from "@/lib/dominio/formato";
import { ETIQUETA_UBICACION, UBICACIONES, veCostos } from "@/lib/dominio/movimientos";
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
  const [tipos, saldos] = await Promise.all([leerTipos(), leerSaldos()]);
  const { renglones, totales, total } = armarTablero(tipos, saldos);

  // Los costos ni siquiera se piden para quien no puede verlos.
  const costos = veCostos(perfil.rol) ? await leerCostosPromedio(renglones.map((r) => r.tipo.id)) : null;
  const valor = costos ? valorizar(renglones, costos) : null;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Hola, {perfil.nombre}</h1>

      <section aria-labelledby="titulo-saldos">
        <h2 id="titulo-saldos" className={TITULO}>
          Toallas por ubicación
        </h2>
        <ul className="grid grid-cols-3 gap-2">
          {UBICACIONES.map((u) => (
            <li key={u} className={`text-center ${TARJETA} px-2`}>
              <p className="text-2xl font-bold tabular-nums">{cifra(totales[u])}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400">{ETIQUETA_UBICACION[u]}</p>
            </li>
          ))}
        </ul>
        <div className={`mt-2 flex items-center justify-between gap-3 ${TARJETA} py-3`}>
          <p className="text-sm">
            <span className="text-lg font-bold tabular-nums">{cifra(total)}</span> toallas en total
          </p>
          {valor ? (
            <p className="text-right text-sm text-slate-600 dark:text-slate-400">
              Valor <span className="text-lg font-bold text-slate-900 tabular-nums dark:text-slate-50">{formatoMoneda(valor.total)}</span>
            </p>
          ) : null}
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
        <ul className="flex flex-col gap-3">
          {renglones.map(({ tipo, cantidades, total: totalTipo }) => {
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
