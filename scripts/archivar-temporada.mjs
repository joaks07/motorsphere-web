#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/archivar-temporada.mjs
//
//  Guarda en el Histórico las clasificaciones finales de una temporada ANTERIOR
//  a la que lleva la app, leídas de Wikipedia. (La que termina se guarda desde
//  nuestros datos con cerrar-temporada.mjs.)
//
//    node scripts/archivar-temporada.mjs --anio 2025              (cuenta, no escribe)
//    node scripts/archivar-temporada.mjs --anio 2025 --escribir
//    ... --serie=f1,motogp   solo esas
//    ... --solo-palmares     no guarda las tablas: solo corrige el palmarés
//                            de ese año (para años anteriores al Histórico)
//    ... --cache paginas.json  { título: html } ya descargado: lo que esté ahí
//                            no se vuelve a pedir
//
//  Solo entra lo que supera las comprobaciones de temporada-pasada.js; lo demás
//  sale en el informe y no se guarda.
// ════════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { paginaRenderizada } from "./comprobar-standings.mjs";
import { FUENTES_BASE } from "./standings-fuentes.js";
import { FUENTES_PASADAS, fuentesDelAnio, entradaDeTemporada, mismaTripulacion } from "./temporada-pasada.js";
import { juntarArchivo, ficheroDeArchivo, correccionesDePalmares, ficheroDePalmares, juntarCorrecciones, campeonDeTabla, TABLA_DEL_PALMARES } from "./archivo-temporada.js";
import { PALMARES_CORREGIDO } from "../src/data/palmares.auto.js";
import { ARCHIVO_AUTO } from "../src/data/seasonArchive.auto.js";
import { PALMARES_MANUAL, STANDINGS_DATA } from "../src/data/standings.js";
import { SEARCH_DATA } from "../src/data/searchData.js";
import { claveNombre } from "../src/data/nombres.js";

// La nacionalidad no cambia de un año a otro: la que falte en la tabla (NASCAR
// no publica banderas) se toma de la ficha o de la clasificación actual.
const GENERICAS = new Set(["", "🏁", "🏳️"]);
const banderas = new Map();
for (const f of SEARCH_DATA) if (f.type === "piloto" && !GENERICAS.has(f.flag || "")) banderas.set(claveNombre(f.name), f.flag);
for (const d of Object.values(STANDINGS_DATA)) for (const x of d.drivers || []) {
  if (!GENERICAS.has(x.flag || "") && !x.name?.includes(" / ") && !banderas.has(claveNombre(x.name))) banderas.set(claveNombre(x.name), x.flag);
}
const conBandera = (fila) => (GENERICAS.has(fila.flag || "") && banderas.has(claveNombre(fila.name))
  ? { ...fila, flag: banderas.get(claveNombre(fila.name)) } : fila);

const args = process.argv.slice(2);
const anio = +(args[args.indexOf("--anio") + 1] || 0);
if (!anio) { console.error("Falta --anio, p. ej. --anio 2025"); process.exit(1); }
const solo = args.find((x) => x.startsWith("--serie="))?.slice(8).split(",");

const soloPalmares = args.includes("--solo-palmares");
const conPalmares = new Set(Object.keys(PALMARES_MANUAL).map((s) => TABLA_DEL_PALMARES[s] || s));
const series = [...new Set([...Object.keys(FUENTES_PASADAS), ...Object.keys(FUENTES_BASE)])]
  .filter((s) => (!solo || solo.includes(s)) && (!soloPalmares || conPalmares.has(s)));

// Cada página se descarga una vez: varias series comparten artículo.
const cache = args.includes("--cache") ? JSON.parse(fs.readFileSync(args[args.indexOf("--cache") + 1], "utf8")) : {};
const paginas = new Map(Object.entries(cache));
const archivo = {};
const fallos = [];
const discrepancias = [];
for (const serie of series) {
  const fuentes = fuentesDelAnio(serie, anio);
  for (const f of fuentes) if (!paginas.has(f.pagina)) paginas.set(f.pagina, await paginaRenderizada(f.pagina, f.lang));
  const delPalmares = Object.keys(PALMARES_MANUAL).find((p) => (TABLA_DEL_PALMARES[p] || p) === serie);
  const campeon = PALMARES_MANUAL[delPalmares]?.find((c) => c.y === anio)?.d;
  const { entrada, problemas, avisos, discrepancia } = entradaDeTemporada(serie, fuentes, (p) => paginas.get(p), { campeon });
  if (entrada && discrepancia) discrepancias.push(`${serie}: ${discrepancia}`);
  if (!entrada) { fallos.push(`${serie}: ${problemas.join(" · ")}`); continue; }
  entrada.drivers = entrada.drivers.map(conBandera);
  archivo[serie] = { [anio]: entrada };
  const c = entrada.drivers[0];
  if (args.includes("--avisos") && avisos.length) console.log(`  · ${serie}: ${avisos.slice(0, 6).join(" · ")}`);
  console.log(`✓ ${serie.padEnd(20)} ${String(entrada.rounds ?? "?").padStart(3)} rondas · ${String(entrada.drivers.length).padStart(3)} pilotos · ${entrada.teams?.length ?? 0} equipos · campeón ${campeonDeTabla(entrada)?.d} (${c.pts})` +
    (avisos.length ? `  [${avisos.length} avisos]` : ""));
}
if (discrepancias.length) console.log(`\nGuardadas con un campeón distinto al del palmarés (${discrepancias.length}) — REVISAR:\n  ${discrepancias.join("\n  ")}`);
if (fallos.length) console.log(`\nNo se guardan (${fallos.length}):\n  ${fallos.join("\n  ")}`);
console.log(`\n${Object.keys(archivo).length} series de ${anio} listas para el Histórico`);

if (!args.includes("--escribir")) { console.log("(sin --escribir: no se guarda nada)"); process.exit(0); }
const escribir = (f, texto) => fs.writeFileSync(fileURLToPath(new URL(`../src/data/${f}`, import.meta.url)), texto);
// Las correcciones de años que no están en el Histórico (--solo-palmares) se
// conservan; las del Histórico se recalculan enteras.
const completo = soloPalmares ? ARCHIVO_AUTO : juntarArchivo(ARCHIVO_AUTO, archivo);
if (!soloPalmares) escribir("seasonArchive.auto.js", ficheroDeArchivo(completo));
const archivados = (serie) => new Set(Object.keys(completo[TABLA_DEL_PALMARES[serie] || serie] || {}));
const previas = Object.fromEntries(Object.entries(PALMARES_CORREGIDO).map(([s, a]) =>
  [s, Object.fromEntries(Object.entries(a).filter(([y, c]) => !archivados(s).has(y)
    // Si el palmarés escrito ya dice lo mismo (se corrigió a mano), sobra.
    && !(PALMARES_MANUAL[s]?.some((e) => e.y === +y && mismaTripulacion(c.d, e.d)))))]));
let correcciones = juntarCorrecciones(previas, correccionesDePalmares(completo, PALMARES_MANUAL, mismaTripulacion));
if (soloPalmares) correcciones = juntarCorrecciones(correcciones, correccionesDePalmares(archivo, PALMARES_MANUAL, mismaTripulacion));
escribir("palmares.auto.js", ficheroDePalmares(correcciones));
console.log(`Escrito ${soloPalmares ? "" : "src/data/seasonArchive.auto.js y "}palmares.auto.js (${Object.values(correcciones).reduce((n, x) => n + Object.keys(x).length, 0)} correcciones)`);

// Las trayectorias de las fichas y las fichas del Histórico salen del archivo
// que se acaba de escribir: se rehacen en otro proceso, que lo lee de disco.
const { execFileSync } = await import("node:child_process");
execFileSync(process.execPath, [fileURLToPath(new URL("./generar-trayectorias.mjs", import.meta.url))], { stdio: "inherit" });
