import type { Metadata } from "next";
import { Suspense } from "react";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { requerirRol } from "@/lib/auth/sesion";
import { leerCausas, leerSaldos, leerTipos } from "@/lib/datos/consultas";
import { FilaCausa, FilaTipo, NuevaCausa, NuevoTipo } from "./formularios";

export const metadata: Metadata = { title: "Catálogos · Control de toallas" };

const TITULO = "text-lg font-semibold text-slate-900 dark:text-slate-50";

export default function PaginaCatalogos() {
  return (
    <div className="flex flex-col gap-6">
      <Encabezado titulo="Catálogos" descripcion="Nada se borra: se desactiva, para conservar la historia." />
      <Suspense fallback={<Cargando />}>
        <Catalogos />
      </Suspense>
    </div>
  );
}

async function Catalogos() {
  await requerirRol("admin");
  const [tipos, causas, saldos] = await Promise.all([leerTipos(), leerCausas(), leerSaldos()]);
  const enSistema = (id: string) => saldos.filter((s) => s.tipo_toalla_id === id).reduce((n, s) => n + s.cantidad, 0);

  return (
    <>
      <section aria-labelledby="titulo-tipos" className="flex flex-col gap-3">
        <h2 id="titulo-tipos" className={TITULO}>
          Tipos de toalla
        </h2>
        <ul className="flex flex-col gap-3">
          {tipos.map((t, i) => (
            <FilaTipo key={t.id} fila={t} enSistema={enSistema(t.id)} primero={i === 0} ultimo={i === tipos.length - 1} />
          ))}
        </ul>
        <NuevoTipo />
      </section>

      {(["baja", "perdida"] as const).map((grupo) => (
        <section key={grupo} aria-labelledby={`titulo-${grupo}`} className="flex flex-col gap-3">
          <h2 id={`titulo-${grupo}`} className={TITULO}>
            {grupo === "baja" ? "Causas de baja" : "Causas de pérdida"}
          </h2>
          <ul className="flex flex-col gap-3">
            {causas
              .filter((c) => c.aplica_a === grupo)
              .map((c) => (
                <FilaCausa key={c.id} fila={c} />
              ))}
          </ul>
        </section>
      ))}
      <NuevaCausa />
    </>
  );
}
