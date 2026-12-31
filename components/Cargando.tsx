/** Fallback de <Suspense>: se ve al instante mientras llegan los datos. */
export function Cargando() {
  return (
    <div role="status" className="flex animate-pulse flex-col gap-3 lg:max-w-3xl">
      <span className="sr-only">Cargando…</span>
      <div className="h-8 w-40 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="h-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}
