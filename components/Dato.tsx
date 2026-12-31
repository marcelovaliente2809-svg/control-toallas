/** Par etiqueta–valor de un resumen. Va dentro de un <dl> de dos columnas. */
export function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <>
      <dt className="text-slate-500">{nombre}</dt>
      <dd className="min-w-0 break-words text-right">{valor}</dd>
    </>
  );
}
