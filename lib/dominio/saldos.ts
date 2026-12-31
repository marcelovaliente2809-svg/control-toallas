// Armado del tablero a partir de v_saldos, y valorización con costo promedio.
// El saldo nunca se guarda: aquí solo se agrupa lo que calcula la base.

import { UBICACIONES, type Ubicacion } from "@/lib/dominio/movimientos";

export type TipoToalla = { id: string; nombre: string; orden: number; activo: boolean };
export type FilaSaldo = { tipo_toalla_id: string; ubicacion: Ubicacion; cantidad: number };
export type Cantidades = Record<Ubicacion, number>;
/** `enPedido` es lo ordenado que no ha llegado: va aparte, nunca suma al total ni al valor. */
export type SaldoDeTipo = { tipo: TipoToalla; cantidades: Cantidades; total: number; enPedido: number };

const enCero = (): Cantidades => ({ bodega: 0, en_uso: 0, lavanderia: 0 });

/** Un renglón por tipo, en su orden. Los desactivados solo salen si aún tienen toallas o algo en pedido. */
export function armarTablero(tipos: TipoToalla[], filas: FilaSaldo[], enPedido: ReadonlyMap<string, number> = new Map()) {
  const porTipo = new Map<string, Cantidades>();
  for (const fila of filas) {
    const cantidades = porTipo.get(fila.tipo_toalla_id) ?? enCero();
    cantidades[fila.ubicacion] += fila.cantidad;
    porTipo.set(fila.tipo_toalla_id, cantidades);
  }

  const totales = enCero();
  const renglones: SaldoDeTipo[] = [];
  for (const tipo of [...tipos].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"))) {
    const cantidades = porTipo.get(tipo.id) ?? enCero();
    const hayToallas = UBICACIONES.some((u) => cantidades[u] !== 0);
    const pedido = enPedido.get(tipo.id) ?? 0;
    if (!tipo.activo && !hayToallas && pedido === 0) continue;
    for (const u of UBICACIONES) totales[u] += cantidades[u];
    renglones.push({ tipo, cantidades, total: UBICACIONES.reduce((s, u) => s + cantidades[u], 0), enPedido: pedido });
  }

  return {
    renglones,
    totales,
    total: UBICACIONES.reduce((s, u) => s + totales[u], 0),
    totalEnPedido: renglones.reduce((s, r) => s + r.enPedido, 0),
  };
}

/** cantidad × costo, sumando en centavos para no arrastrar errores de coma flotante. */
export function monto(cantidad: number, costoUnitario: number): number {
  return (cantidad * Math.round(costoUnitario * 100)) / 100;
}

/**
 * Valor del inventario. `sinCosto` lista los tipos con toallas pero sin costo
 * conocido: no suman, y hay que decirlo para que el total no engañe.
 */
export function valorizar(renglones: SaldoDeTipo[], costos: ReadonlyMap<string, number | null>) {
  let centavos = 0;
  const sinCosto: string[] = [];
  const porTipo = new Map<string, number>();
  for (const { tipo, total } of renglones) {
    if (total === 0) continue;
    const costo = costos.get(tipo.id);
    if (costo === null || costo === undefined) {
      sinCosto.push(tipo.nombre);
      continue;
    }
    const valor = monto(total, costo);
    porTipo.set(tipo.id, valor);
    centavos += Math.round(valor * 100);
  }
  return { total: centavos / 100, porTipo, sinCosto };
}
