#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/actualizar-calendario.mjs
//
//  Genera src/data/calendario.auto.js con el calendario de una temporada,
//  leído de los artículos de temporada de Wikipedia de cada serie.
//
//    node scripts/actualizar-calendario.mjs --anio 2027            (cuenta, no escribe)
//    node scripts/actualizar-calendario.mjs --anio 2027 --escribir
//
//  Se puede repetir cuantas veces haga falta: los calendarios provisionales
//  cambian durante el invierno y cada ejecución rehace el fichero entero. Las
//  series cuyo artículo aún no existe se quedan fuera hasta que exista.
//  La lógica sin red está en calendario-temporada.js.
// ════════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITIO } from "../src/config/sitio.js";
import { CIRCUITS } from "../src/data/circuits.js";
import { FICHAS_CIRCUITOS } from "../src/data/fichasCircuitos.js";
import { RACES_MANUAL } from "../src/data/calendar.js";
import { FUENTES } from "./standings-fuentes.js";
import { citasDeTemporada, juntarCitas, paginasDeTemporada, circuitoDeLaSerie } from "./fichas-circuitos.js";
import { SERIE_DE_CLAVE, carrerasDeSerie, sinRepetidas, ficheroDeCalendario } from "./calendario-temporada.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UA = `Motorsphere/1.0 (calendario de temporada; ${SITIO})`;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2);
const escribir = args.includes("--escribir");
// Sin --anio: de julio en adelante, la temporada que viene; antes, la de este año.
const hoy = new Date();
const anio = +(args[args.indexOf("--anio") + 1] || 0) || (hoy.getUTCMonth() >= 6 ? hoy.getUTCFullYear() + 1 : hoy.getUTCFullYear());

async function wikipedia(parametros) {
  for (let i = 1; i <= 6; i++) {
    await dormir(350 * i);
    try {
      const r = await fetch("https://en.wikipedia.org/w/api.php", {
        method: "POST", body: new URLSearchParams({ format: "json", formatversion: "2", ...parametros }), headers: { "user-agent": UA },
      });
      if (r.status === 429 || r.status >= 500) { await dormir(3000 * i); continue; }
      return r.ok ? await r.json() : null;
    } catch { await dormir(1500 * i); }
  }
  return null;
}

async function destinosDe(titulos) {
  const destinos = new Map();
  for (let i = 0; i < titulos.length; i += 50) {
    const lote = titulos.slice(i, i + 50);
    const d = await wikipedia({ action: "query", titles: lote.join("|"), redirects: "1" });
    const norm = new Map((d?.query?.normalized || []).map((n) => [n.from, n.to]));
    const red = new Map((d?.query?.redirects || []).map((n) => [n.from, n.to]));
    for (const t of lote) {
      let x = norm.get(t) || t;
      for (let n = 0; n < 3 && red.has(x); n++) x = red.get(x);
      destinos.set(t, x);
    }
  }
  return destinos;
}

// ── Leer ────────────────────────────────────────────────────────────────────
const paginas = Object.entries(paginasDeTemporada(FUENTES, anio)).filter(([clave]) => SERIE_DE_CLAVE[clave]);
const porSerie = {};
const sinCitas = [];
for (const [clave, pagina] of paginas) {
  const d = await wikipedia({ action: "parse", page: pagina, prop: "text", redirects: "1" });
  const invierno = /\d{4}[–-]\d{2}/.test(pagina);
  const lista = d?.parse?.text ? citasDeTemporada(d.parse.text, (mes) => (invierno && mes >= 8 ? anio - 1 : anio)) : [];
  // Solo las de esta temporada (las de invierno empiezan en otoño del año anterior).
  const desde = invierno ? `${anio - 1}-08-01` : `${anio}-01-01`;
  const enRango = lista.filter((c) => c.fecha >= desde && c.fecha <= `${anio}-12-31`);
  if (!enRango.length) sinCitas.push(`${clave} (${pagina})`);
  porSerie[clave] = enRango.map((c) => ({ ...c, serie: clave }));
  process.stdout.write(enRango.length ? "." : "x");
}
console.log();

// Nombre del circuito: el nuestro, si el enlace de Wikipedia es de uno de los nuestros.
const destinos = await destinosDe([...new Set(Object.values(porSerie).flat().flatMap((c) => c.titulos))]);
const porArticulo = new Map();
for (const [id, f] of Object.entries(FICHAS_CIRCUITOS)) {
  if (f.articulo) porArticulo.set(f.articulo, [...(porArticulo.get(f.articulo) || []), id]);
}
const nombreDe = Object.fromEntries(CIRCUITS.map((c) => [c.id, c.name]));
const lonDe = Object.fromEntries(CIRCUITS.map((c) => [c.id, c.lon]));

const carreras = [];
for (const [clave, citas] of Object.entries(porSerie)) {
  const conCircuito = citas.map((c) => {
    const articulo = c.titulos.map((t) => destinos.get(t) ?? t).find((t) => porArticulo.has(t));
    const id = articulo ? circuitoDeLaSerie(porArticulo.get(articulo), clave) : null;
    return { ...c, circuito: id ? nombreDe[id] : c.nombre, lon: id ? lonDe[id] : undefined };
  });
  carreras.push(...carrerasDeSerie(clave, juntarCitas(conCircuito), anio));
}
const nuevas = sinRepetidas(carreras, RACES_MANUAL);

// ── Contar y escribir ───────────────────────────────────────────────────────
const cuenta = {};
for (const c of nuevas) cuenta[c.series] = (cuenta[c.series] || 0) + 1;
console.log(`Temporada ${anio}: ${nuevas.length} carreras en ${Object.keys(cuenta).length} series`);
console.log(Object.entries(cuenta).map(([s, n]) => `${s} ${n}`).join(" · "));
console.log(`Series sin calendario todavía: ${sinCitas.join(", ") || "ninguna"}`);
for (const c of nuevas.filter((x) => x.series === "F1").slice(0, 4)) console.log(`  ${new Date(c.ts).toISOString().slice(0, 10)}  ${c.name} · ${c.circuit}`);

if (!escribir) { console.log("(sin --escribir: no se guarda nada)"); process.exit(0); }
if (nuevas.length < 50) { console.log("Muy pocas carreras: no se escribe. ¿Existen ya los artículos de temporada?"); process.exit(1); }
fs.writeFileSync(path.join(RAIZ, "src/data/calendario.auto.js"),
  ficheroDeCalendario(anio, nuevas, new Date().toISOString().slice(0, 10)));
console.log("Escrito src/data/calendario.auto.js");
