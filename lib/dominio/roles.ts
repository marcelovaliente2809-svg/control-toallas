// Roles del sistema. Espejo del enum `rol` de la base de datos (PLAN.md §2.1).
// La autoridad real está en la DB (RLS + rol_actual()); esto solo ayuda a la UI.

export const ROLES = ["compras", "housekeeping", "admin"] as const;
export type Rol = (typeof ROLES)[number];

export const ETIQUETA_ROL: Record<Rol, string> = {
  compras: "Compras",
  housekeeping: "Housekeeping",
  admin: "Administrador",
};

export function esRol(valor: unknown): valor is Rol {
  return typeof valor === "string" && (ROLES as readonly string[]).includes(valor);
}
