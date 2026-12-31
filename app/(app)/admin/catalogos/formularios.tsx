"use client";

import { useActionState, useState } from "react";
import { Aviso } from "@/components/Aviso";
import { Boton } from "@/components/Boton";
import { CONTROL, ETIQUETA, TARJETA } from "@/components/estilos";
import type { EstadoFormulario } from "@/lib/validacion/acceso";
import { guardarCausa, guardarTipoToalla, moverTipoToalla } from "./actions";

const INICIAL: EstadoFormulario = {};

function Resultado({ estado }: { estado: EstadoFormulario }) {
  if (estado.error) return <Aviso tipo="error">{estado.error}</Aviso>;
  if (estado.exito) return <Aviso tipo="exito">{estado.exito}</Aviso>;
  return null;
}

type Fila = { id: string; nombre: string; activo: boolean };

/** Renombrar y activar/desactivar, para un tipo de toalla o una causa. */
function Editar({ fila, accion, advertencia }: { fila: Fila; accion: typeof guardarTipoToalla; advertencia?: string }) {
  const [estado, enviar, pendiente] = useActionState(accion, INICIAL);
  const [nombre, setNombre] = useState(fila.nombre);

  return (
    <div className="flex flex-col gap-2">
      <form action={enviar} className="flex gap-2">
        <input type="hidden" name="id" value={fila.id} />
        <input type="hidden" name="activo" value={fila.activo ? "si" : "no"} />
        <input
          name="nombre"
          aria-label={`Nombre de ${fila.nombre}`}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={60}
          required
          className={CONTROL}
        />
        <Boton type="submit" variante="secundario" disabled={pendiente || nombre.trim() === fila.nombre}>
          Guardar
        </Boton>
      </form>
      {/* Envía el nombre ya guardado: activar o desactivar no renombra de paso */}
      <form action={enviar}>
        <input type="hidden" name="id" value={fila.id} />
        <input type="hidden" name="nombre" value={fila.nombre} />
        <input type="hidden" name="activo" value={fila.activo ? "no" : "si"} />
        <Boton type="submit" variante="secundario" disabled={pendiente} className="w-full">
          {fila.activo ? "Desactivar" : "Activar"}
        </Boton>
      </form>
      {fila.activo && advertencia ? <p className="text-xs text-amber-700 dark:text-amber-400">{advertencia}</p> : null}
      <Resultado estado={estado} />
    </div>
  );
}

function Estado({ activo }: { activo: boolean }) {
  return activo ? null : (
    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
      Desactivado
    </span>
  );
}

export function FilaTipo({ fila, enSistema, primero, ultimo }: { fila: Fila; enSistema: number; primero: boolean; ultimo: boolean }) {
  const [estado, mover, moviendo] = useActionState(moverTipoToalla, INICIAL);

  return (
    <li className={`flex flex-col gap-2 ${TARJETA}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 font-semibold">
          <span className="truncate">{fila.nombre}</span>
          <Estado activo={fila.activo} />
        </span>
        <form action={mover} className="flex shrink-0 gap-1">
          <input type="hidden" name="id" value={fila.id} />
          <Boton type="submit" name="direccion" value="-1" variante="secundario" disabled={moviendo || primero} aria-label={`Subir ${fila.nombre}`}>
            ↑
          </Boton>
          <Boton type="submit" name="direccion" value="1" variante="secundario" disabled={moviendo || ultimo} aria-label={`Bajar ${fila.nombre}`}>
            ↓
          </Boton>
        </form>
      </div>
      {estado.error ? <Aviso tipo="error">{estado.error}</Aviso> : null}
      <Editar
        fila={fila}
        accion={guardarTipoToalla}
        advertencia={
          enSistema > 0
            ? `Hay ${enSistema} en el sistema. Si lo desactivas, no se podrán mover hasta reactivarlo.`
            : undefined
        }
      />
    </li>
  );
}

type FilaDeCausa = Fila & { requiere_habitacion: boolean };

/** Marca o desmarca la causa sin tocar su nombre ni si está activa. */
function MarcaHabitacion({ fila }: { fila: FilaDeCausa }) {
  const [estado, enviar, pendiente] = useActionState(guardarCausa, INICIAL);
  return (
    <form action={enviar} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={fila.id} />
      <input type="hidden" name="nombre" value={fila.nombre} />
      <input type="hidden" name="activo" value={fila.activo ? "si" : "no"} />
      <input type="hidden" name="requiere_habitacion" value={fila.requiere_habitacion ? "no" : "si"} />
      <Boton type="submit" variante="secundario" disabled={pendiente}>
        {fila.requiere_habitacion ? "No pedir habitación" : "Pedir habitación"}
      </Boton>
      <Resultado estado={estado} />
    </form>
  );
}

export function FilaCausa({ fila }: { fila: FilaDeCausa }) {
  return (
    <li className={`flex flex-col gap-2 ${TARJETA}`}>
      <span className="flex flex-wrap items-center gap-2 font-semibold">
        {fila.nombre}
        <Estado activo={fila.activo} />
        {fila.requiere_habitacion ? (
          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-950 dark:text-teal-300">
            Requiere habitación
          </span>
        ) : null}
      </span>
      <Editar fila={fila} accion={guardarCausa} />
      <MarcaHabitacion fila={fila} />
    </li>
  );
}

export function NuevoTipo() {
  const [estado, enviar, pendiente] = useActionState(guardarTipoToalla, INICIAL);
  return (
    <form action={enviar} className={`flex flex-col gap-3 lg:max-w-xl ${TARJETA}`}>
      <input type="hidden" name="activo" value="si" />
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Nuevo tipo de toalla</span>
        <input name="nombre" defaultValue={estado.error ? estado.valores?.nombre : ""} maxLength={60} required className={CONTROL} />
      </label>
      <Resultado estado={estado} />
      <Boton type="submit" disabled={pendiente}>
        Agregar tipo
      </Boton>
    </form>
  );
}

export function NuevaCausa() {
  const [estado, enviar, pendiente] = useActionState(guardarCausa, INICIAL);
  return (
    <form action={enviar} className={`flex flex-col gap-3 lg:max-w-xl ${TARJETA}`}>
      <input type="hidden" name="activo" value="si" />
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Nueva causa</span>
        <input name="nombre" defaultValue={estado.error ? estado.valores?.nombre : ""} maxLength={60} required className={CONTROL} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={ETIQUETA}>Se usa en</span>
        <select name="aplica_a" defaultValue="" required className={CONTROL}>
          <option value="" disabled>
            Elige…
          </option>
          <option value="baja">Bajas</option>
          <option value="perdida">Pérdidas</option>
        </select>
      </label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          name="requiere_habitacion"
          value="si"
          defaultChecked={Boolean(estado.error) && estado.valores?.requiere_habitacion === "si"}
          className="size-5 accent-teal-700"
        />
        <span className={ETIQUETA}>Requiere habitación</span>
      </label>
      <Resultado estado={estado} />
      <Boton type="submit" disabled={pendiente}>
        Agregar causa
      </Boton>
    </form>
  );
}
