// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · vigilar-texto — ¿trae texto raro lo que se va a publicar?
//
//  Resultados y clasificaciones se publican sin revisión porque los números
//  tienen que cuadrar con los totales oficiales. Pero junto a los números van
//  textos sacados de Wikipedia (pilotos, equipos, nombre de la última carrera),
//  y esos no los comprueba ningún total: un vandalismo en la página llegaría a
//  la app. Este script compara lo que hay en el último commit con lo que se va
//  a publicar y mira solo los textos NUEVOS:
//    · cada uno tiene que parecer un nombre: letras, números, banderas y la
//      puntuación de siempre, hasta MAX_LARGO caracteres;
//    · no puede haber más de MAX_NUEVOS en una tanda. Una semana normal trae
//      un nombre de carrera por serie y algún sustituto; una parrilla entera
//      nueva (empieza la temporada) se revisa a mano una vez.
//  Si algo no pasa, sale con 1 y lo explica: el workflow lo manda a un PR en
//  vez de publicarlo.
//
//  USO: node scripts/vigilar-texto.mjs [fichero…]
//       (por defecto, standings.auto.js y raceResults.gt.js)
// ════════════════════════════════════════════════════════════════════════════
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const MAX_NUEVOS = 12;
export const MAX_LARGO = 60;
// Letras y marcas de cualquier alfabeto, números, banderas y emoji de serie,
// espacios y la puntuación que llevan los nombres de pilotos, equipos y
// carreras («O'Ward», «Rodríguez», «Mercedes-AMG», «D.C.», «#51», «🇪🇸»), y la
// «~» de los códigos de piloto sin ficha («f1~rafaelcamara»).
const PARECE_NOMBRE = /^[\p{L}\p{M}\p{N}\p{RI}\p{Extended_Pictographic}️‍ .,'’&()/+\-–:#*~_%・!?"]*$/u;

/** Todos los textos de un valor (claves de objeto incluidas). */
export function textos(valor, fuera = new Set()) {
  if (typeof valor === "string") fuera.add(valor);
  else if (Array.isArray(valor)) valor.forEach((v) => textos(v, fuera));
  else if (valor && typeof valor === "object") for (const [k, v] of Object.entries(valor)) { fuera.add(k); textos(v, fuera); }
  return fuera;
}

/** Problemas de los textos nuevos de `despues` respecto a `antes`. */
export function problemas(antes, despues) {
  const viejos = textos(antes);
  const nuevos = [...textos(despues)].filter((t) => !viejos.has(t));
  const fuera = [];
  for (const t of nuevos) {
    if (t.length > MAX_LARGO) fuera.push(`demasiado largo (${t.length}): ${JSON.stringify(t.slice(0, 80))}`);
    else if (!PARECE_NOMBRE.test(t)) fuera.push(`caracteres raros: ${JSON.stringify(t)}`);
  }
  if (nuevos.length > MAX_NUEVOS) fuera.push(`${nuevos.length} textos nuevos de una vez (máximo ${MAX_NUEVOS}): ${nuevos.slice(0, 15).map((t) => JSON.stringify(t)).join(", ")}…`);
  return { nuevos, fuera };
}

async function cargar(ruta) {
  const m = await import(pathToFileURL(ruta).href + `?v=${Date.now()}`);
  return Object.fromEntries(Object.entries(m));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const ficheros = process.argv.slice(2).length ? process.argv.slice(2) : ["src/data/standings.auto.js", "src/data/raceResults.gt.js"];
  const dir = mkdtempSync(join(tmpdir(), "vigilar-"));
  const todos = [];
  let nuevosTotal = 0;
  const antes = {}, despues = {};
  for (const f of ficheros) {
    let previo = "";
    try { previo = execFileSync("git", ["show", `HEAD:${f}`], { encoding: "utf8" }); } catch { /* fichero nuevo */ }
    const copia = join(dir, f.replaceAll("/", "_").replace(/\.js$/, ".mjs"));
    writeFileSync(copia, previo);
    antes[f] = previo ? await cargar(copia) : {};
    despues[f] = await cargar(f);
  }
  const { nuevos, fuera } = problemas(antes, despues);
  nuevosTotal = nuevos.length;
  todos.push(...fuera);
  if (todos.length) {
    console.log("✗ Texto sin revisar en lo que se iba a publicar:");
    for (const p of todos) console.log(`  · ${p}`);
    process.exit(1);
  }
  console.log(`✓ ${nuevosTotal} textos nuevos, todos con pinta de nombre: ${nuevos.map((t) => JSON.stringify(t)).join(", ") || "ninguno"}`);
}
