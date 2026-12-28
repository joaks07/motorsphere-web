#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/actualizar-parrillas.mjs
//
//  Lee la parrilla de la temporada siguiente de cada categoría y escribe
//  src/data/parrillas.auto.js. Las parrillas se completan durante el invierno:
//  conviene repetirlo: lo hace el proceso de los lunes (clasificaciones.yml).
//
//    node scripts/actualizar-parrillas.mjs                (la siguiente a TEMPORADA; cuenta, no escribe)
//    node scripts/actualizar-parrillas.mjs --escribir
//    node scripts/actualizar-parrillas.mjs --anio 2028 --escribir
//
//  Una serie cuya página no tiene aún tabla de inscritos conserva lo que tenía.
// ════════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { paginaRenderizada, recortar } from "./comprobar-standings.mjs";
import { FUENTES_BASE, paginaDelAnio } from "./standings-fuentes.js";
import { anclaEn } from "./temporada-pasada.js";
import { parrillaDeHtml, ficheroParrillas, SECCIONES_INSCRITOS } from "./parrillas.js";
import { TEMPORADA } from "../src/config/temporada.js";

const args = process.argv.slice(2);
// Sin --anio, la temporada siguiente a la de las clasificaciones.
const anio = args.includes("--anio") ? +args[args.indexOf("--anio") + 1] : TEMPORADA + 1;
if (!Number.isInteger(anio) || anio < 2000) { console.error("Año no válido: --anio 2027"); process.exit(1); }
const DESTINO = fileURLToPath(new URL("../src/data/parrillas.auto.js", import.meta.url));

// La página de temporada de cada categoría de la app (con el año 2026, como en
// FUENTES_BASE). Las que leen su clasificación de una plantilla o no están en
// FUENTES llevan aquí su artículo.
const PAGINAS = {
  ...Object.fromEntries(Object.entries(FUENTES_BASE).map(([k, v]) => [k, v[0].pagina])),
  f1: "2026 Formula One World Championship",
  nascar: "2026 NASCAR Cup Series",
  xfinity: "2026 NASCAR O'Reilly Auto Parts Series",
  // «Craftsman Truck Series» es una redirección: la API no la sigue.
  trucks: "2026 NASCAR Truck Series",
};
// Las clases de resistencia comparten artículo con su serie, y cada una tiene
// su tabla de inscritos en una subsección con el nombre de la clase.
const CLASES = {
  wec_hypercar: ["Hypercar"], wec_gt3: ["LMGT3"],
  asian_hypercar: ["Hypercar"], asian_lmp2: ["LMP2"], asian_gt3: ["GT3"],
  elms_lmp2: ["LMP2"], elms_lmp3: ["LMP3"], elms_gt3: ["LMGT3", "GT3"],
};

let previas = {};
try { previas = (await import("../src/data/parrillas.auto.js")).PARRILLAS || {}; } catch { /* primera vez */ }

const porSerie = {};
const sin = [];
for (const [serie, base] of Object.entries(PAGINAS)) {
  const pagina = paginaDelAnio(base, anio);
  const html = await paginaRenderizada(pagina);
  let pilotos = null;
  if (html) {
    for (const s of CLASES[serie] || SECCIONES_INSCRITOS) {
      const trozo = recortar(html, anclaEn(html, `id="${s}"`));
      if (trozo && (pilotos = parrillaDeHtml(trozo, { equipoDe: serie === "f1" ? "constructor" : "equipo" }))) break;
    }
  }
  if (pilotos) {
    porSerie[serie] = { pagina, pilotos };
    const equipos = new Set(pilotos.map((p) => p.team)).size;
    console.log(`✓ ${serie.padEnd(20)} ${String(pilotos.length).padStart(3)} pilotos · ${String(equipos).padStart(2)} equipos · ${pilotos.slice(0, 3).map((p) => `${p.name} (${p.team})`).join(", ")}`);
  } else if (previas[serie]) {
    porSerie[serie] = previas[serie];
    sin.push(`${serie} (se conserva)`);
  } else sin.push(`${serie}${html ? "" : " (sin página)"}`);
}
console.log(`\n${Object.keys(porSerie).length} parrillas de ${anio} · sin parrilla aún: ${sin.join(", ") || "ninguna"}`);
if (!args.includes("--escribir")) { console.log("(sin --escribir: no se guarda nada)"); process.exit(0); }
fs.writeFileSync(DESTINO, ficheroParrillas(anio, porSerie));
console.log("Escrito src/data/parrillas.auto.js");
