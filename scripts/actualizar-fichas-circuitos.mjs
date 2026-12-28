#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/actualizar-fichas-circuitos.mjs
//
//  Mantiene src/data/fichasCircuitos.js. Sin --escribir solo cuenta qué cambiaría.
//
//    --calendario [--anio 2027]  citas del año, de los artículos de temporada
//    --recuadros                 apertura, variantes y récord de cada circuito
//    --trazados                  redibuja los trazados de OpenStreetMap
//    --auditar                   procedencia de los diagramas de Commons
//    --rotulos                   marca los diagramas con texto dentro (el
//                                juego de adivinar el circuito no los usa)
//    --juego                     dibuja desde OpenStreetMap todos los circuitos
//                                que se pueda, sin rótulos, para ese juego
//
//  Cada parte toca solo lo suyo: refrescar el calendario no puede cambiar un
//  diagrama ya revisado. Los de Commons se eligieron a ojo y por eso ninguna
//  opción los busca de nuevo.
//
//  Circuito nuevo: añade su línea al fichero con {"articulo":"Título en la
//  Wikipedia inglesa"} y ejecuta --recuadros y --calendario.
// ════════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITIO } from "../src/config/sitio.js";
import { CIRCUITS } from "../src/data/circuits.js";
import { STANDINGS_DATA } from "../src/data/standings.js";
import { SUB_STANDINGS_DATA } from "../src/data/subChampionships.js";
import { varianteActual } from "../src/data/fichaCircuito.js";
import { FICHAS_CIRCUITOS, NOMBRES_SERIE } from "../src/data/fichasCircuitos.js";
import { FUENTES } from "./standings-fuentes.js";
import {
  aplicarRecuadro, citasDeTemporada, ficheroDeFichas, leerRecuadro, paginasDeTemporada,
  repartirCitas, senalesDeProcedencia, TRAZADOS_REVISADOS,
} from "./fichas-circuitos.js";
import { creditoOsm, mejorVuelta, svgDeVuelta, tramosDe, TRAZADOS_OSM } from "./trazados-osm.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UA = `Motorsphere/1.0 (ficha tecnica de circuitos; ${SITIO})`;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const args = process.argv.slice(2);
const escribir = args.includes("--escribir");
const anio = +(args[args.indexOf("--anio") + 1] || 0) || new Date().getFullYear();

async function mediawiki(host, parametros) {
  for (let i = 1; i <= 6; i++) {
    await dormir(350 * i);
    try {
      const r = await fetch(`https://${host}/w/api.php`, {
        method: "POST", body: new URLSearchParams({ format: "json", formatversion: "2", ...parametros }), headers: { "user-agent": UA },
      });
      if (r.status === 429 || r.status >= 500) { await dormir(3000 * i); continue; }
      return r.ok ? await r.json() : null;
    } catch { await dormir(1500 * i); }
  }
  return null;
}
const wikipedia = (p) => mediawiki("en.wikipedia.org", p);
const commons = (p) => mediawiki("commons.wikimedia.org", p);

/** Conserva el orden de las claves: así el diff enseña solo lo que cambió. */
function fijar(ficha, clave, valor) {
  if (valor) ficha[clave] = valor;
  else delete ficha[clave];
}

function guardar(fichas, nombres) {
  if (!escribir) { console.log("Sin --escribir: no se ha tocado nada."); return; }
  fs.writeFileSync(path.join(RAIZ, "src/data/fichasCircuitos.js"), ficheroDeFichas(fichas, nombres));
  console.log("Escrito src/data/fichasCircuitos.js");
}

// ── Calendario ──────────────────────────────────────────────────────────────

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

async function calendario(fichas, nombres) {
  const citas = [];
  const sinCitas = [];
  for (const [serie, pagina] of Object.entries(paginasDeTemporada(FUENTES, anio))) {
    const d = await wikipedia({ action: "parse", page: pagina, prop: "text", redirects: "1" });
    const invierno = /\d{4}[–-]\d{2}/.test(pagina);
    const lista = d?.parse?.text ? citasDeTemporada(d.parse.text, (mes) => (invierno && mes >= 8 ? anio - 1 : anio)) : [];
    if (!lista.length) sinCitas.push(`${serie} (${pagina})`);
    citas.push(...lista.map((c) => ({ ...c, serie })));
    process.stdout.write(lista.length ? "." : "x");
  }
  console.log();

  const destinos = await destinosDe([...new Set(citas.flatMap((c) => c.titulos))]);
  const { carreras, sinCircuito } = repartirCitas(citas, destinos, fichas);
  const cuenta = (m) => Object.values(m).reduce((n, l) => n + l.length, 0);
  const antes = Object.fromEntries(Object.entries(fichas).map(([id, f]) => [id, f.carreras || []]));
  const iguales = Object.keys(fichas).filter((id) => JSON.stringify(antes[id]) === JSON.stringify(carreras[id] || [])).length;

  console.log(`Citas: ${cuenta(antes)} antes, ${cuenta(carreras)} ahora · ${iguales} de ${Object.keys(fichas).length} circuitos sin cambios`);
  console.log(`Series sin citas: ${sinCitas.join(", ") || "ninguna"}`);
  console.log(`Sin circuito nuestro: ${Object.entries(sinCircuito).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([t, n]) => `${t} (${n})`).join(" · ") || "ninguna"}`);
  for (const id of Object.keys(fichas).filter((x) => JSON.stringify(antes[x]) !== JSON.stringify(carreras[x] || [])).slice(0, 12)) {
    console.log(`  ${id}: ${antes[id].length} → ${(carreras[id] || []).length}`);
  }

  // Con el año recién empezado la mitad de los artículos no existe todavía, y
  // escribir borraría las citas de esas series.
  if (cuenta(carreras) < cuenta(antes) * 0.6) {
    console.log("Demasiadas citas menos: no se escribe. Vuelve cuando estén los artículos de temporada.");
    return;
  }
  for (const [id, f] of Object.entries(fichas)) fijar(f, "carreras", carreras[id]);
  const todas = { ...STANDINGS_DATA, ...SUB_STANDINGS_DATA };
  for (const { serie } of citas) nombres[serie] ||= todas[serie]?.name || serie;
  guardar(fichas, nombres);
}

// ── Recuadros ───────────────────────────────────────────────────────────────

async function recuadros(fichas, nombres) {
  let cambios = 0;
  for (const c of CIRCUITS) {
    const ficha = fichas[c.id];
    if (!ficha?.articulo) continue;
    const d = await wikipedia({ action: "parse", page: ficha.articulo, prop: "text", section: "0", redirects: "1" });
    const r = d?.parse?.text ? leerRecuadro(d.parse.text) : null;
    if (!r) { console.log(`  ${c.id}: sin recuadro en «${ficha.articulo}»`); continue; }
    const nueva = aplicarRecuadro(c.id, ficha, r, (variantes) => varianteActual({ variantes }, c));
    for (const k of ["apertura", "web", "variantes", "record"]) {
      if (JSON.stringify(ficha[k]) === JSON.stringify(nueva[k])) continue;
      cambios++;
      console.log(`  ${c.id}.${k}: ${JSON.stringify(ficha[k])?.slice(0, 70)} → ${JSON.stringify(nueva[k])?.slice(0, 70)}`);
      fijar(ficha, k, nueva[k]);
    }
  }
  console.log(`Cambios: ${cambios}`);
  guardar(fichas, nombres);
}

// ── Trazados de OpenStreetMap ───────────────────────────────────────────────

/** La API corta en 50 000 nodos: las zonas densas se piden por trozos. */
async function bajarOsm([oeste, sur, este, norte], profundidad = 0) {
  await dormir(1200);
  const bbox = [oeste, sur, este, norte].map((n) => n.toFixed(5)).join(",");
  const r = await fetch(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${bbox}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(120000) });
  if (r.status === 400 && profundidad < 4) {
    const x = (oeste + este) / 2, y = (sur + norte) / 2;
    const trozos = [[oeste, sur, x, y], [x, sur, este, y], [oeste, y, x, norte], [x, y, este, norte]];
    const elementos = [];
    for (const t of trozos) elementos.push(...await bajarOsm(t, profundidad + 1));
    return elementos;
  }
  if (!r.ok) throw new Error(`OSM ${r.status}: ${(await r.text()).slice(0, 80)}`);
  return (await r.json()).elements;
}

async function trazados(fichas, nombres) {
  const carpeta = path.join(RAIZ, "public/trazados");
  fs.mkdirSync(carpeta, { recursive: true });
  for (const [id, conf] of Object.entries(TRAZADOS_OSM)) {
    const c = CIRCUITS.find((x) => x.id === id);
    const m = 0.02, k = m / Math.cos((c.lat * Math.PI) / 180);
    const elementos = await bajarOsm([c.lon - k, c.lat - m, c.lon + k, c.lat + m]);
    const unicos = [...new Map(elementos.map((e) => [`${e.type}${e.id}`, e])).values()];
    const { tramos, boxes } = tramosDe(unicos, conf);
    const vuelta = mejorVuelta(tramos, conf.km);
    const error = vuelta ? Math.abs(vuelta.km - conf.km) / conf.km : 1;
    if (error > 0.035) { console.log(`  ${id}: ninguna vuelta mide ${conf.km} km (${vuelta?.km.toFixed(3)}); se deja como estaba`); continue; }
    console.log(`  ${id}: ${vuelta.km.toFixed(3)} km (oficial ${conf.km}) · vías ${vuelta.vias.length}`);
    if (!escribir) continue;
    fs.writeFileSync(path.join(carpeta, `${id}.svg`), svgDeVuelta(vuelta, boxes));
    fijar(fichas[id], "trazado", creditoOsm(id, c));
  }
  guardar(fichas, nombres);
}

// ── Trazados del juego ──────────────────────────────────────────────────────

/**
 * El juego de adivinar el circuito necesita dibujos sin texto y con el mismo
 * estilo, y los de Commons casi siempre rotulan el nombre o las curvas. Se
 * dibujan desde OpenStreetMap; los que no cuadran con la longitud oficial
 * (urbanos sin vías de carrera, sobre todo) se quedan fuera del juego.
 *
 * La API de OpenStreetMap no es para descargas masivas: tras unos cuantos
 * circuitos responde 429. Por eso cada ejecución se salta lo ya dibujado, va
 * despacio y se para en seco ante el primer 429. Se completa poco a poco,
 * en ejecuciones separadas por horas, no insistiendo.
 */
async function trazadosJuego() {
  const carpeta = path.join(RAIZ, "public/trazados/juego");
  fs.mkdirSync(carpeta, { recursive: true });
  const yaHechos = new Set(fs.readdirSync(carpeta).map((n) => n.replace(/.svg$/, "")));
  let nuevos = 0;
  for (const c of CIRCUITS) {
    if (yaHechos.has(c.id)) continue;
    const km = varianteActual(FICHAS_CIRCUITOS[c.id], c)?.km || parseFloat(c.length);
    if (!km || !Number.isFinite(c.lat)) continue;
    try {
      await dormir(8000);
      const m = 0.02, k = m / Math.cos((c.lat * Math.PI) / 180);
      const elementos = await bajarOsm([c.lon - k, c.lat - m, c.lon + k, c.lat + m]);
      const unicos = [...new Map(elementos.map((e) => [`${e.type}${e.id}`, e])).values()];
      const { tramos } = tramosDe(unicos, TRAZADOS_OSM[c.id] || {});
      const vuelta = tramos.length ? mejorVuelta(tramos, km) : null;
      const error = vuelta ? Math.abs(vuelta.km - km) / km : 1;
      if (error > 0.035) { console.log(`  ${c.id}: no (${vuelta ? vuelta.km.toFixed(2) + " km de " + km : "sin vías"})`); continue; }
      if (escribir) fs.writeFileSync(path.join(carpeta, `${c.id}.svg`), svgDeVuelta(vuelta, []));
      nuevos++;
      console.log(`  ${c.id}: ${vuelta.km.toFixed(3)} km`);
    } catch (e) {
      if (/OSM 429/.test(e.message)) { console.log("OpenStreetMap pide parar (429): se deja aquí."); break; }
      console.log(`  ${c.id}: error ${e.message.slice(0, 60)}`);
    }
  }
  const todos = fs.readdirSync(carpeta).filter((n) => n.endsWith(".svg")).map((n) => n.slice(0, -4)).sort();
  console.log(`Nuevos ${nuevos} · en total ${todos.length} de ${CIRCUITS.length}`);
  if (!escribir) return;
  fs.writeFileSync(path.join(RAIZ, "src/data/trazadosJuego.js"), `// GENERADO por scripts/actualizar-fichas-circuitos.mjs --juego. No editar a mano.
//
// Circuitos con dibujo propio sin rótulos en public/trazados/juego/, hecho con
// datos de OpenStreetMap (© OpenStreetMap contributors, ODbL). Lo usa el juego
// de adivinar el circuito, junto a los trazados de la ficha que no llevan texto.
export const TRAZADOS_JUEGO = ${JSON.stringify(todos)};
`);
}

// ── Auditoría ───────────────────────────────────────────────────────────────

async function auditar(fichas) {
  const autores = {};
  const pendientes = [];
  for (const [id, { trazado }] of Object.entries(fichas)) {
    if (!trazado?.title || !trazado.page?.includes("commons.wikimedia.org")) continue;
    const d = await commons({
      action: "query", titles: `File:${trazado.title}`, prop: "imageinfo|revisions|categories", redirects: "1",
      iiprop: "user", iilimit: "30", cllimit: "60", clshow: "hidden", rvprop: "content", rvslots: "main", rvlimit: "1",
    });
    const p = d?.query?.pages?.[0];
    if (!p || p.missing) { pendientes.push(`${id}: el fichero ya no está en Commons`); continue; }
    const subidor = p.imageinfo?.at(-1)?.user || "desconocido";
    (autores[subidor] ||= []).push(id);
    const señales = senalesDeProcedencia(p.revisions?.[0]?.slots?.main?.content || "", (p.categories || []).map((x) => x.title));
    if (señales.length && !TRAZADOS_REVISADOS[trazado.title]) pendientes.push(`${id} · ${trazado.title}: ${señales.join(" ; ")}`);
    process.stdout.write(señales.length ? "!" : ".");
  }
  console.log();
  console.log(Object.entries(autores).sort((a, b) => b[1].length - a[1].length).map(([a, l]) => `${a}=${l.length}`).join(" | "));
  console.log(pendientes.length ? `Por revisar:\n  ${pendientes.join("\n  ")}` : "Nada por revisar.");
  if (pendientes.length) process.exitCode = 1;
}

// ── Rótulos ─────────────────────────────────────────────────────────────────

/** Fichero original de Commons a partir de la miniatura que se sirve. */
export const originalDe = (src) => src.replace("/thumb/", "/").replace(/\/[^/]+$/, "");

/**
 * Muchos diagramas de Commons llevan el nombre del circuito o de sus curvas
 * escrito dentro. En la ficha da igual; en el juego de adivinar el circuito
 * destripan la respuesta. Un SVG se lee; un PNG no se puede comprobar y se
 * da por rotulado. Los dibujos propios de OpenStreetMap no llevan texto.
 */
async function rotulos(fichas, nombres) {
  let con = 0, sin = 0;
  for (const [id, f] of Object.entries(fichas)) {
    const t = f.trazado;
    if (!t) continue;
    let rotulado = true;
    if (t.src.startsWith("/trazados/")) rotulado = false;
    else if (/\.svg$/i.test(originalDe(t.src))) {
      await dormir(400);
      try {
        const r = await fetch(originalDe(t.src), { headers: { "user-agent": UA } });
        if (r.ok) rotulado = /<(text|tspan|textPath)[\s>]/.test(await r.text());
      } catch { /* sin red: se queda como rotulado, que es lo prudente */ }
    }
    if (t.rotulado !== rotulado) console.log(`  ${id}: ${rotulado ? "con texto" : "sin texto"}`);
    t.rotulado = rotulado;
    rotulado ? con++ : sin++;
  }
  console.log(`Sin texto: ${sin} · con texto o sin comprobar: ${con}`);
  guardar(fichas, nombres);
}

// ─────────────────────────────────────────────────────────────────────────────

const fichas = structuredClone(FICHAS_CIRCUITOS);
const nombres = { ...NOMBRES_SERIE };
if (args.includes("--calendario")) await calendario(fichas, nombres);
else if (args.includes("--recuadros")) await recuadros(fichas, nombres);
else if (args.includes("--trazados")) await trazados(fichas, nombres);
else if (args.includes("--auditar")) await auditar(fichas);
else if (args.includes("--rotulos")) await rotulos(fichas, nombres);
else if (args.includes("--juego")) await trazadosJuego();
else console.log("Uso: actualizar-fichas-circuitos.mjs --calendario [--anio N] | --recuadros | --trazados | --auditar | --rotulos  [--escribir]");
