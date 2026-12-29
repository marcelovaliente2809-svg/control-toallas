// Corre supabase/tests/*.test.sql (pgTAP) sin Docker, sobre PGlite.
// Uso: npm run test:db
// No reemplaza a `supabase test db`: el esquema auth es un stub mínimo.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { crearDb, RAIZ } from "./db/crear-db.mjs";

const carpeta = path.join(RAIZ, "supabase/tests");
let total = 0;
let fallas = 0;

for (const archivo of readdirSync(carpeta).filter((a) => a.endsWith(".sql")).sort()) {
  const db = await crearDb(); // base limpia por archivo
  let lineas = [];
  try {
    const resultados = await db.exec(readFileSync(path.join(carpeta, archivo), "utf8"));
    lineas = resultados
      .flatMap((r) => r.rows.flatMap((fila) => Object.values(fila)))
      .filter((v) => typeof v === "string")
      .flatMap((v) => v.split("\n"));
  } catch (error) {
    console.error(`✗ ${archivo}: el script se detuvo: ${error.message}`);
    fallas += 1;
  }

  const malas = lineas.filter((l) => l.startsWith("not ok"));
  const buenas = lineas.filter((l) => /^ok \d/.test(l));
  total += buenas.length + malas.length;
  fallas += malas.length;

  console.log(`${malas.length ? "✗" : "✓"} ${archivo}: ${buenas.length} ok, ${malas.length} fallidas`);
  // Con fallas, pgTAP explica cada una en líneas que empiezan con "#".
  if (malas.length) lineas.filter((l) => /^(not ok|#)/.test(l)).forEach((l) => console.log("  " + l));
  await db.close();
}

console.log(`\n${total} comprobaciones, ${fallas} fallas`);
process.exit(fallas || total === 0 ? 1 : 0);
