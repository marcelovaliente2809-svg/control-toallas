import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Boton } from "@/components/Boton";
import { Cargando } from "@/components/Cargando";
import { Encabezado } from "@/components/Encabezado";
import { CONTROL, ENLACE_BOTON, ETIQUETA, REJILLA_TRIPLE, TARJETA } from "@/components/estilos";
import { FilaMovimiento } from "@/components/FilaMovimiento";
import { requerirPerfil } from "@/lib/auth/sesion";
import { leerMovimientos, leerTipos, leerUsuarios } from "@/lib/datos/consultas";
import { ETIQUETA_TIPO, TIPOS_MOVIMIENTO, veCostos } from "@/lib/dominio/movimientos";
import { esquemaFiltros, type Filtros } from "@/lib/validacion/movimientos";

export const metadata: Metadata = { title: "Movimientos · Control de toallas" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function PaginaMovimientos({ searchParams }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <Encabezado titulo="Movimientos" />
      <Suspense fallback={<Cargando />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function enlacePagina(filtros: Filtros, pagina: number): string {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries({ ...filtros, pagina })) {
    if (valor !== undefined && !(clave === "pagina" && valor === 1)) params.set(clave, String(valor));
  }
  return params.size ? `/movimientos?${params}` : "/movimientos";
}

async function Lista({ searchParams }: Props) {
  const filtros = esquemaFiltros.parse(await searchParams);
  const perfil = await requerirPerfil();
  const [{ movimientos, hayMas }, tipos, usuarios] = await Promise.all([
    leerMovimientos(filtros),
    leerTipos(),
    leerUsuarios(),
  ]);

  const toallas = new Map(tipos.map((t) => [t.id, t.nombre]));
  const personas = new Map(usuarios.map((u) => [u.id, u.nombre]));
  const activos = [filtros.desde, filtros.hasta, filtros.tipo, filtros.toalla, filtros.usuario].filter(Boolean).length;

  return (
    <>
      <details className={TARJETA}>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
          Filtros{activos ? ` (${activos} ${activos === 1 ? "activo" : "activos"})` : ""}
        </summary>
        {/* key: al cambiar la URL, los campos muestran los filtros vigentes */}
        <Form key={enlacePagina(filtros, 1)} action="/movimientos" className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-3">
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className={ETIQUETA}>Desde</span>
            <input type="date" name="desde" defaultValue={filtros.desde} className={CONTROL} />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className={ETIQUETA}>Hasta</span>
            <input type="date" name="hasta" defaultValue={filtros.hasta} className={CONTROL} />
          </label>
          <Selector nombre="tipo" etiqueta="Movimiento" valor={filtros.tipo} opciones={TIPOS_MOVIMIENTO.map((t) => [t, ETIQUETA_TIPO[t]])} />
          <Selector nombre="toalla" etiqueta="Toalla" valor={filtros.toalla} opciones={tipos.map((t) => [t.id, t.nombre])} />
          <div className="col-span-2 lg:col-span-1">
            <Selector nombre="usuario" etiqueta="Usuario" valor={filtros.usuario} opciones={usuarios.map((u) => [u.id, u.nombre])} />
          </div>
          <div className="col-span-2 grid grid-cols-2 gap-3 lg:col-span-1 lg:self-end">
            <Boton type="submit">Filtrar</Boton>
            <Link href="/movimientos" className={ENLACE_BOTON}>
              Limpiar
            </Link>
          </div>
        </Form>
      </details>

      {movimientos.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          {activos ? "No hay movimientos con esos filtros." : "Todavía no hay movimientos."}
        </p>
      ) : (
        <ul className={REJILLA_TRIPLE}>
          {movimientos.map((m) => (
            <FilaMovimiento
              key={m.id}
              m={m}
              toalla={toallas.get(m.tipo_toalla_id) ?? "—"}
              persona={personas.get(m.creado_por) ?? "—"}
              conCostos={veCostos(perfil.rol)}
            />
          ))}
        </ul>
      )}

      {filtros.pagina > 1 || hayMas ? (
        <nav aria-label="Páginas" className="flex justify-between gap-3">
          {filtros.pagina > 1 ? (
            <Link href={enlacePagina(filtros, filtros.pagina - 1)} className={ENLACE_BOTON}>
              ← Más recientes
            </Link>
          ) : (
            <span />
          )}
          {hayMas ? (
            <Link href={enlacePagina(filtros, filtros.pagina + 1)} className={ENLACE_BOTON}>
              Anteriores →
            </Link>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}

function Selector({
  nombre,
  etiqueta,
  valor,
  opciones,
}: {
  nombre: string;
  etiqueta: string;
  valor?: string;
  opciones: (readonly [string, string])[];
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className={ETIQUETA}>{etiqueta}</span>
      <select name={nombre} defaultValue={valor ?? ""} className={CONTROL}>
        <option value="">Todos</option>
        {opciones.map(([id, texto]) => (
          <option key={id} value={id}>
            {texto}
          </option>
        ))}
      </select>
    </label>
  );
}
