#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/actualizar-trayectorias-previas.mjs
//
//  Lee el artículo de Wikipedia de cada piloto con biografía, o con un título
//  anterior al Histórico, y saca de sus tablas la carrera anterior a 2020 y las
//  series que no archivamos. Escribe
//  src/data/trayectoriasPrevias.auto.js, que la ficha junta con nuestras
//  clasificaciones (ver src/data/carreraVerificada.js).
//
//    node scripts/actualizar-trayectorias-previas.mjs              (cuenta, no escribe)
//    node scripts/actualizar-trayectorias-previas.mjs --escribir
//      --cache fichero.json   guarda los artículos y no vuelve a pedirlos
//
//  Solo se usa un artículo si se comprueba que es el de ese piloto: tiene que
//  haber corrido la misma serie el mismo año que en nuestras tablas. A quien no
//  se le encuentra artículo no se le inventa carrera: se queda con la nuestra.
//
//  Las peticiones van de 20 en 20, en serie y con pausa. No hace falta en ningún
//  flujo automático: el pasado no cambia. Se pasa a mano al añadir biografías.
// ════════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { carreraDeArticulo, esSuArticulo, ficheroDePrevias, nacimientoDe, temporadasDe } from "./trayectorias-previas.js";
import { DRIVER_PROFILES } from "../src/data/driverProfiles.js";
import { FICHAS_HISTORICAS } from "../src/data/fichasHistoricas.auto.js";
import { RETIRADOS } from "../src/data/retirados.auto.js";
import { SEARCH_DATA } from "../src/data/searchData.js";
import { TRAYECTORIAS } from "../src/data/trayectorias.auto.js";
import { trayectoriaDe, yaEnTablas } from "../src/data/carreraVerificada.js";
import { claveNombre, palabrasNombre } from "../src/data/nombres.js";
import { biografiaDe } from "../src/data/biografias.js";
import { titulosDe } from "../src/data/titulos.js";
import { TEMPORADA } from "../src/config/temporada.js";

const args = process.argv.slice(2);
const FICHERO_CACHE = args.includes("--cache") ? args[args.indexOf("--cache") + 1] : null;
const cache = FICHERO_CACHE && fs.existsSync(FICHERO_CACHE)
  ? JSON.parse(fs.readFileSync(FICHERO_CACHE, "utf8")) : { destino: {}, paginas: {} };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Wikipedia ────────────────────────────────────────────────────────────────
async function pedirLote(titulos) {
  const url = "https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1" +
    "&format=json&formatversion=2&maxlag=5&titles=" + encodeURIComponent(titulos.join("|"));
  for (let intento = 1; intento <= 5; intento++) {
    await esperar(1000 * intento);
    const r = await fetch(url, { headers: { "user-agent": "driver-career-check/1.0" } });
    if (r.status === 429 || r.status >= 500) { await esperar(15000 * intento); continue; }
    if (!r.ok) throw new Error(`Wikipedia responde ${r.status}`);
    const d = await r.json();
    if (d.error) { await esperar(5000 * intento); continue; }
    // Del título pedido al de la página: normalizado y luego redirección.
    const destino = new Map(titulos.map((t) => [t, t]));
    for (const lista of [d.query?.normalized || [], d.query?.redirects || []]) {
      for (const { from, to } of lista) for (const [t, v] of destino) if (v === from) destino.set(t, to);
    }
    for (const p of d.query?.pages || []) cache.paginas[p.title] = p.revisions?.[0]?.slots?.main?.content ?? null;
    for (const [t, v] of destino) cache.destino[t] = v;
    return;
  }
  throw new Error("Wikipedia no responde");
}

async function pedir(titulos) {
  const faltan = [...new Set(titulos)].filter((t) => t && cache.destino[t] === undefined);
  for (let i = 0; i < faltan.length; i += 20) {
    await pedirLote(faltan.slice(i, i + 20));
    if (FICHERO_CACHE) fs.writeFileSync(FICHERO_CACHE, JSON.stringify(cache));
    process.stdout.write(`  ${Math.min(i + 20, faltan.length)}/${faltan.length}\r`);
  }
}
const paginaDe = (titulo) => cache.paginas[cache.destino[titulo] ?? titulo] || null;

// Los más conocidos tienen sus tablas en una página aparte («Career results of
// Jimmie Johnson»), a la que remite su artículo.
const aparte = (texto) => [...(texto || "").matchAll(/\{\{\s*(?:main|main article|further|see also)\s*\|([^}]+)\}\}/gi)].flatMap((m) => m[1].split("|"))
  .map((t) => t.trim()).filter((t) => /^(career results of|list of career achievements by|nascar career of) [^#]+$/i.test(t));
const textoDe = (titulo) => {
  const texto = paginaDe(titulo);
  return texto && [texto, ...aparte(texto).map(paginaDe)].filter(Boolean).join("\n");
};

// ── A quién buscar: quien tiene biografía, y quien ganó un título antes de lo
// que archivamos (si no, su ficha lo cuenta en la cabecera y no dice cuándo) ─
const ARCHIVO_DESDE = Math.min(...Object.values(TRAYECTORIAS).flatMap((p) => p.t.map((f) => f[0])));
const MES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, oct: 10, nov: 11, dic: 12 };
const fechaDe = (dob) => {
  const m = /^(\d{1,2}) (\p{L}{3})\p{L}* (\d{4})$/u.exec(dob || "");
  return m ? { anio: +m[3], mes: MES[m[2].toLowerCase()], dia: +m[1] } : null;
};
const pilotos = new Map();   // biografía o nombre → { nombre, nombres, perfil, trayectoria }
for (const ficha of [...SEARCH_DATA.filter((d) => d.type === "piloto"), ...FICHAS_HISTORICAS]) {
  const perfil = biografiaDe(ficha.code, ficha);
  if (!perfil && !titulosDe([ficha.name]).some((t) => t.anios.some((y) => y < ARCHIVO_DESDE))) continue;
  const id = perfil || palabrasNombre(ficha.name).join(" "), nombre = perfil?.full || ficha.name;
  const p = pilotos.get(id) || pilotos.set(id, { perfil, nombre, nombres: new Set([nombre]) }).get(id);
  p.nombres.add(ficha.name);
}
for (const p of pilotos.values()) {
  p.nombres = [...p.nombres];
  p.trayectoria = trayectoriaDe(TRAYECTORIAS, ...p.nombres);
}

/** El primer artículo de la lista que es el suyo. */
function articuloDe(p, titulos) {
  for (const titulo of titulos) {
    const texto = textoDe(titulo);
    if (!texto) continue;
    const carrera = carreraDeArticulo(texto);
    if (!carrera.carreras.length) continue;
    const nacimiento = nacimientoDe(texto);
    if (esSuArticulo(carrera, p.trayectoria, nacimiento, fechaDe(p.perfil?.dob))) {
      return { titulo: cache.destino[titulo] ?? titulo, carrera, nacimiento };
    }
  }
  return null;
}

// Su artículo no trae la temporada de nuestras tablas, pero son ellos. Wall y
// Estep, leídos: los dos vienen de los campeonatos de Porsche de su país. A los
// demás enlaza la página de la temporada en la que salen (DTM 2020, Asian LMS
// 2019-20, ELMS 2020 y MXGP 2024).
const A_MANO = { "David Wall": "David Wall (racing driver)", "Trenton Estep": "Trenton Estep",
  "Benoît Tréluyer": "Benoît Tréluyer", "Takashi Kogure": "Takashi Kogure", "Nicolas Minassian": "Nicolas Minassian",
  "Antonio Cairoli": "Tony Cairoli" };

const directos = (p) => [p.perfil?.wikiQuery, ...p.nombres.map((n) => RETIRADOS[claveNombre(n)]?.pagina), ...p.nombres].filter(Boolean);
await pedir([...pilotos.values()].flatMap(directos));
await pedir([...pilotos.values()].flatMap(directos).flatMap((t) => aparte(paginaDe(t))));
for (const p of pilotos.values()) p.articulo = articuloDe(p, directos(p));

// Sin artículo con el nombre a secas: el que lleva el oficio entre paréntesis y
// los que enumera la página de desambiguación.
const alternativos = (p) => p.nombres.flatMap((n) => {
  const enlaces = (textoDe(n) || "").split("\n").filter((l) => /^\s*\*.*(rac(ing|er)|motorcycl|motorsport)/i.test(l))
    .map((l) => /\[\[([^\]|#]+)/.exec(l)?.[1]).filter(Boolean);
  return [...enlaces, `${n} (racing driver)`, `${n} (motorcyclist)`, `${n} (motorcycle racer)`];
});
const pendientes = [...pilotos.values()].filter((p) => !p.articulo);
await pedir(pendientes.flatMap(alternativos));
for (const p of pendientes) {
  const titulo = A_MANO[p.nombre], texto = titulo && textoDe(titulo);
  p.articulo = texto ? { titulo, carrera: carreraDeArticulo(texto), nacimiento: nacimientoDe(texto) } : articuloDe(p, alternativos(p));
}

// ── Resultado ────────────────────────────────────────────────────────────────
const previas = {};
const sinArticulo = [];
for (const p of pilotos.values()) {
  if (!p.articulo) { sinArticulo.push(p.nombre); continue; }
  const { titulo, carrera, nacimiento } = p.articulo;
  const entrada = { n: p.nombre, a: titulo, t: temporadasDe(carrera, TEMPORADA - 1).filter((f) => !yaEnTablas(p.trayectoria, f)) };
  if (nacimiento) entrada.nac = [nacimiento.anio, nacimiento.mes, nacimiento.dia];
  previas[palabrasNombre(p.nombre).join(" ")] = entrada;
}
const lineas = Object.values(previas).reduce((s, p) => s + p.t.length, 0);
console.log(`${pilotos.size} pilotos con biografía o título · ${Object.keys(previas).length} con su artículo · ${lineas} temporadas`);
console.log(`${sinArticulo.length} sin artículo comprobado: ${sinArticulo.join(", ")}`);

if (!args.includes("--escribir")) { console.log("(sin --escribir: no se guarda nada)"); process.exit(0); }
fs.writeFileSync(fileURLToPath(new URL("../src/data/trayectoriasPrevias.auto.js", import.meta.url)), ficheroDePrevias(previas));
console.log("Escrito src/data/trayectoriasPrevias.auto.js");
