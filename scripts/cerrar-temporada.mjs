#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/cerrar-temporada.mjs
//
//  Guarda las clasificaciones finales de una temporada en el Histórico
//  (src/data/seasonArchive.auto.js). Es el primer paso del cambio de
//  temporada: ver TEMPORADA.md.
//
//    node scripts/cerrar-temporada.mjs --anio 2026             (cuenta, no escribe)
//    node scripts/cerrar-temporada.mjs --anio 2026 --escribir
//    ... --todas   también las series que no han llegado a su última ronda
//
//  Se puede repetir: rehace las series de ese año y conserva los demás años.
// ════════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { STANDINGS_DATA } from "../src/data/standings.js";
import { ARCHIVO_AUTO } from "../src/data/seasonArchive.auto.js";
import { archivoDeTemporada, juntarArchivo, ficheroDeArchivo, campeonDeTabla } from "./archivo-temporada.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const anio = +(args[args.indexOf("--anio") + 1] || 0);
if (!anio) { console.error("Falta --anio, p. ej. --anio 2026"); process.exit(1); }

const { archivo, sinTerminar } = archivoDeTemporada(STANDINGS_DATA, anio, { todas: args.includes("--todas") });
console.log(`Temporada ${anio}: ${Object.keys(archivo).length} series para el Histórico`);
for (const [serie, t] of Object.entries(archivo)) {
  const c = t[anio].drivers[0];
  console.log(`  ${serie.padEnd(14)} ${t[anio].rounds ?? "?"} rondas · campeón ${campeonDeTabla(t[anio])?.d} (${c?.pts ?? "—"})`);
}
if (sinTerminar.length) console.log(`Sin terminar (no se guardan sin --todas): ${sinTerminar.join(", ")}`);

if (!args.includes("--escribir")) { console.log("(sin --escribir: no se guarda nada)"); process.exit(0); }
fs.writeFileSync(path.join(RAIZ, "src/data/seasonArchive.auto.js"), ficheroDeArchivo(juntarArchivo(ARCHIVO_AUTO, archivo)));
console.log("Escrito src/data/seasonArchive.auto.js");

// Con el año nuevo en el Histórico, las trayectorias de las fichas y las
// fichas de quien solo está en el Histórico se rehacen (otro proceso: el
// archivo recién escrito tiene que leerse de disco, no de la caché).
const { execFileSync } = await import("node:child_process");
execFileSync(process.execPath, [path.join(RAIZ, "scripts/generar-trayectorias.mjs")], { stdio: "inherit" });
