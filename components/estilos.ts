// Clases compartidas. Todo lo que se toca mide al menos 44px (CLAUDE.md).
// En escritorio (lg) las pantallas usan rejillas; el celular queda en una columna.

/** Lista de tarjetas: una columna en el celular, dos en escritorio. */
export const REJILLA = "grid grid-cols-1 gap-3 lg:grid-cols-2";

/** Lista de tarjetas cortas: hasta tres columnas en pantallas anchas. */
export const REJILLA_TRIPLE = "grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3";

/** Campos de un formulario, lado a lado en escritorio. */
export const CAMPOS = "grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start";

/** Botón principal de un formulario: en escritorio no ocupa todo el ancho. */
export const ACCION = "lg:min-w-72 lg:self-start";

/** Resúmenes y confirmaciones: a todo lo ancho, la etiqueta quedaría lejos del valor. */
export const ANGOSTO = "lg:max-w-2xl";

export const CONTROL =
  "h-12 w-full min-w-0 rounded-lg border border-borde-control bg-superficie px-3 text-base text-slate-900 shadow-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

/** Fondo, borde y sombra de todo lo que se levanta sobre la página. Colores en globals.css. */
export const SUPERFICIE =
  "border border-borde bg-superficie shadow-tarjeta dark:border-slate-800 dark:bg-slate-900/60";

export const TARJETA = `rounded-xl p-4 ${SUPERFICIE}`;

export const ETIQUETA = "text-sm font-medium text-slate-700 dark:text-slate-200";

export const ENLACE_BOTON_PRIMARIO =
  "inline-flex min-h-12 items-center justify-center rounded-lg bg-teal-700 px-5 text-base font-semibold text-white hover:bg-teal-800";

export const ENLACE_BOTON =
  "inline-flex min-h-12 items-center justify-center rounded-lg border border-borde-control bg-superficie px-5 text-base font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800";
