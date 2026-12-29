type ErrorDeBase = { code?: string; message: string };

/**
 * Los mensajes que las funciones de la base lanzan a propósito (RAISE) están en
 * español y explican qué hacer: se muestran tal cual. El resto se traduce.
 */
export function mensajeDeError(error: ErrorDeBase): string {
  // P0001: raise_exception. 42501: permisos (también con mensaje propio en las RPC).
  if (error.code === "P0001") return error.message;
  if (error.code === "42501") {
    return error.message.startsWith("permission denied") ? "No tienes permiso para hacer esto." : error.message;
  }
  if (error.code === "23505") return "Ya existe un registro igual.";
  // La app pide una función que la base aún no tiene.
  if (error.code === "PGRST202") {
    return "Falta aplicar la última migración en la base de datos (npm run db:push).";
  }
  return "No se pudo completar la operación. Revisa tu conexión y vuelve a intentar.";
}
