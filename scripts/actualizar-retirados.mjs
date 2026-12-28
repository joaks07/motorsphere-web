#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/actualizar-retirados.mjs
//
//  Decide qué pilotos de nuestras tablas (temporada en curso e Histórico) están
//  retirados, según la entradilla de su artículo de Wikipedia (retirados.js), y
//  escribe src/data/retirados.auto.js. Con eso la ficha dice «Retirado».
//
//    node scripts/actualizar-retirados.mjs              (cuenta, no escribe)
//    node scripts/actualizar-retirados.mjs --escribir
//
//  Quien está en una parrilla de la temporada siguiente no se consulta: corre.
//  Las peticiones van de 20 en 20 y en serie, con pausa entre ellas.
// ════════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { estadoSegunEntradilla, ficheroRetirados, NO_MARCAR } from "./retirados.js";
import { ARCHIVO_AUTO } from "../src/data/seasonArchive.auto.js";
import { PARRILLAS } from "../src/data/parrillas.auto.js";
import { tablasDePilotos } from "../src/data/tablasPilotos.js";
import { claveNombre } from "../src/data/nombres.js";
import { temporadaDeDatos } from "../src/data/temporadaDeDatos.js";
import { SITIO } from "../src/config/sitio.js";

const UA = `Motorsphere/1.0 (fichas de pilotos; ${SITIO})`;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const MOTOS = new Set(["motogp", "moto2", "moto3", "worldsbk", "bsb", "motoamerica", "rookies_cup", "mxgp"]);
const nombres = (s) => (s || "").split(" / ").map((n) => n.trim()).filter(Boolean);

// ── Última temporada de cada piloto en nuestros datos ───────────────────────
const ultima = new Map();   // clave → { name, anio, serie, team }
const GENERICAS = new Set(["", "🏁", "🏳️"]);
const anota = (name, anio, serie, team, flag) => {
  const k = claveNombre(name);
  if (!k) return;
  const previa = ultima.get(k);
  const bandera = !GENERICAS.has(flag || "") ? flag : previa?.flag;
  if (!previa || anio > previa.anio) ultima.set(k, { name, anio, serie, ...(team ? { team } : {}), ...(bandera ? { flag: bandera } : {}) });
  else if (bandera && !previa.flag) previa.flag = bandera;
};
for (const [serie, anios] of Object.entries(ARCHIVO_AUTO)) {
  for (const [anio, t] of Object.entries(anios)) {
    for (const fila of t.drivers || []) for (const n of nombres(fila.name)) anota(n, +anio, serie, fila.team?.replace(/\s+#\S+$/, ""), fila.flag);
  }
}
for (const { clave, datos } of tablasDePilotos()) {
  for (const fila of datos.drivers || []) for (const n of nombres(fila.name)) anota(n, temporadaDeDatos(datos), clave, fila.team && fila.team !== "—" ? fila.team : null, fila.flag);
}
const corre = new Set(Object.values(PARRILLAS).flatMap((p) => p.pilotos.map((x) => claveNombre(x.name))));
const candidatos = [...ultima.entries()].filter(([k]) => !corre.has(k));
console.log(`${ultima.size} pilotos en nuestros datos · ${candidatos.length} sin parrilla para la temporada que viene`);

// ── Wikipedia ────────────────────────────────────────────────────────────────
async function entradillas(titulos) {
  const url = "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1" +
    "&prop=extracts|pageprops&exintro=1&explaintext=1&exlimit=20&ppprop=disambiguation&titles=" +
    encodeURIComponent(titulos.join("|"));
  for (let intento = 1; intento <= 5; intento++) {
    await esperar(700 * intento);
    const r = await fetch(url, { headers: { "user-agent": UA } });
    if (r.status === 429) continue;
    if (!r.ok) return new Map();
    const d = await r.json();
    // Del título pedido al de la página: normalizado y luego redirección.
    const destino = new Map(titulos.map((t) => [t, t]));
    for (const { from, to } of d.query?.normalized || []) for (const [t, v] of destino) if (v === from) destino.set(t, to);
    for (const { from, to } of d.query?.redirects || []) for (const [t, v] of destino) if (v === from) destino.set(t, to);
    const paginas = new Map((d.query?.pages || []).map((p) => [p.title, p]));
    return new Map(titulos.map((t) => {
      const p = paginas.get(destino.get(t));
      return [t, p && !p.missing && !p.pageprops?.disambiguation ? { titulo: p.title, texto: p.extract || "" } : null];
    }));
  }
  return new Map();
}

async function consultar(pares) {   // [[clave, titulo]]
  const salida = new Map();
  for (let i = 0; i < pares.length; i += 20) {
    const trozo = pares.slice(i, i + 20);
    const r = await entradillas(trozo.map(([, t]) => t));
    for (const [k, t] of trozo) salida.set(k, r.get(t) || null);
    if (i % 400 === 0) process.stdout.write(`  ${i}/${pares.length}\r`);
  }
  return salida;
}

const retirados = {};
const sinArticulo = [];
let activos = 0;
const primera = await consultar(candidatos.map(([k, v]) => [k, v.name]));
const estadoDe = (k, v, art) => estadoSegunEntradilla(art?.texto, MOTOS.has(v.serie));
// Sin artículo claro con el nombre a secas, el que lleva el oficio entre paréntesis.
const segunda = candidatos.filter(([k, v]) => !estadoDe(k, v, primera.get(k)))
  .map(([k, v]) => [k, `${v.name} (${MOTOS.has(v.serie) ? "motorcycle racer" : "racing driver"})`]);
const resto = await consultar(segunda);
for (const [k, v] of candidatos) {
  const art = estadoDe(k, v, primera.get(k)) ? primera.get(k) : resto.get(k);
  const estado = estadoDe(k, v, art);
  if (estado === "retirado" && !NO_MARCAR.has(k)) retirados[k] = { name: v.name, pagina: art.titulo, ...(v.flag ? { flag: v.flag } : {}), ultima: { anio: v.anio, serie: v.serie, ...(v.team ? { team: v.team } : {}) } };
  else if (estado === "activo") activos++;
  else sinArticulo.push(v.name);
}
console.log(`\n${Object.keys(retirados).length} retirados · ${activos} en activo · ${sinArticulo.length} sin artículo claro (no se marcan)`);
console.log(Object.values(retirados).slice(0, 40).map((r) => `${r.name} (${r.ultima.anio} ${r.ultima.serie})`).join(", "));

if (!process.argv.includes("--escribir")) { console.log("(sin --escribir: no se guarda nada)"); process.exit(0); }
fs.writeFileSync(fileURLToPath(new URL("../src/data/retirados.auto.js", import.meta.url)), ficheroRetirados(retirados));
console.log("Escrito src/data/retirados.auto.js");
