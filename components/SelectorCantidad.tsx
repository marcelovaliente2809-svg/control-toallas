import { CONTROL } from "@/components/estilos";
import { CANTIDAD_MAXIMA } from "@/lib/validacion/movimientos";

type Props = {
  id: string;
  /** Nombre del tipo de toalla, para las etiquetas de los botones. */
  nombre: string;
  /** "" = sin cantidad */
  valor: string;
  onCambiar: (valor: string) => void;
  /** Se pide más de lo que hay o de lo pendiente. */
  invalido?: boolean;
};

/** Botones − / + y teclado numérico. */
export function SelectorCantidad({ id, nombre, valor, onCambiar, invalido = false }: Props) {
  const cantidad = Number(valor || 0);
  const poner = (n: number) => onCambiar(n > 0 ? String(Math.min(n, CANTIDAD_MAXIMA)) : "");

  return (
    <div className="flex items-center gap-2">
      <BotonPaso etiqueta={`Quitar una: ${nombre}`} onClick={() => poner(cantidad - 1)} disabled={cantidad === 0}>
        −
      </BotonPaso>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={valor}
        aria-invalid={invalido || undefined}
        onChange={(e) => poner(Number(e.target.value.replace(/\D/g, "")))}
        className={`${CONTROL} text-center text-xl font-bold tabular-nums ${invalido ? "border-red-500 dark:border-red-500" : ""}`}
      />
      <BotonPaso etiqueta={`Agregar una: ${nombre}`} onClick={() => poner(cantidad + 1)}>
        +
      </BotonPaso>
    </div>
  );
}

function BotonPaso({ etiqueta, children, ...resto }: React.ButtonHTMLAttributes<HTMLButtonElement> & { etiqueta: string }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      className="size-12 shrink-0 rounded-lg border border-borde-control bg-superficie text-2xl font-semibold select-none active:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:active:bg-slate-800"
      {...resto}
    >
      {children}
    </button>
  );
}
