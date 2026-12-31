import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta: string;
  error?: string;
};

/** Input con etiqueta y mensaje de error. Alto mínimo de 48px para uso táctil. */
export function Campo({ etiqueta, error, id, name, className = "", ...resto }: Props) {
  const idCampo = id ?? name;
  const idError = `${idCampo}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={idCampo} className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {etiqueta}
      </label>
      <input
        id={idCampo}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        className={`h-12 rounded-lg border bg-superficie px-3 text-base text-slate-900 shadow-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30 dark:bg-slate-900 dark:text-slate-100 ${
          error ? "border-red-500" : "border-borde-control dark:border-slate-700"
        } ${className}`}
        {...resto}
      />
      {error ? (
        <p id={idError} className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}
