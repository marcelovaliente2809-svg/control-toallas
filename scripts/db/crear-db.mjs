// Postgres en memoria (PGlite) con el stub de Supabase y todas las migraciones aplicadas.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgtap } from "@electric-sql/pglite-pgtap";

export const RAIZ = path.resolve(import.meta.dirname, "../..");

const leer = (ruta) => readFileSync(path.join(RAIZ, ruta), "utf8");

export async function crearDb() {
  const db = new PGlite({ extensions: { pgtap } });
  await db.exec(leer("scripts/db/stub-supabase.sql"));

  for (const archivo of readdirSync(path.join(RAIZ, "supabase/migrations")).sort()) {
    if (!archivo.endsWith(".sql")) continue;
    try {
      await db.exec(leer(`supabase/migrations/${archivo}`));
    } catch (error) {
      throw new Error(`Falló la migración ${archivo}: ${error.message}`);
    }
  }
  await db.exec("set search_path = public, extensions");
  return db;
}
