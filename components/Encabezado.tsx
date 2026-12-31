export function Encabezado({ titulo, descripcion }: { titulo: string; descripcion?: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl dark:text-slate-50">{titulo}</h1>
      {descripcion ? <p className="text-sm text-slate-600 dark:text-slate-400">{descripcion}</p> : null}
    </div>
  );
}
