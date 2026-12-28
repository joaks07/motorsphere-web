#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/actualizar-inscritos.mjs
//
//  Lee la lista de inscritos de cada artículo de temporada y escribe
//  src/data/inscritos.auto.js. Corre cada semana junto a la propuesta de
//  clasificaciones (.github/workflows/clasificaciones.yml), así que el cambio
//  llega en el mismo pull request y se revisa igual.
//
//  Una serie cuya página no tenga tabla reconocible se queda con lo que tenía:
//  sin datos, el Fantasy deja fichar a toda la clasificación, como antes.
// ════════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { SITIO } from "../src/config/sitio.js";
import { INSCRITOS } from "../src/data/inscritos.auto.js";
import { FUENTES } from "./standings-fuentes.js";
import { ficheroInscritos, inscritosDeHtml } from "./inscritos.js";

const UA = `Motorsphere/1.0 (inscritos por ronda; ${SITIO})`;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const DESTINO = fileURLToPath(new URL("../src/data/inscritos.auto.js", import.meta.url));

// La clasificación de F1 sale de una plantilla aparte, sin lista de inscritos:
// la suya está en el artículo de temporada.
const PAGINAS = {
  ...Object.fromEntries(Object.entries(FUENTES).map(([k, v]) => [k, v[0].pagina])),
  f1: "2026 Formula One World Championship",
};

async function pagina(titulo) {
  for (let i = 1; i <= 4; i++) {
    await esperar(600 * i);
    const r = await fetch(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({
      action: "parse", page: titulo, prop: "text", redirects: "1", format: "json", formatversion: "2",
    })}`, { headers: { "user-agent": UA } });
    if (r.status === 429 || r.status >= 500) continue;
    return r.ok ? (await r.json())?.parse?.text || null : null;
  }
  return null;
}

const leidas = new Map();
const porSerie = {};
const sinTabla = [];
for (const [serie, titulo] of Object.entries(PAGINAS)) {
  if (!leidas.has(titulo)) leidas.set(titulo, inscritosDeHtml((await pagina(titulo)) || ""));
  const lista = leidas.get(titulo);
  if (lista) porSerie[serie] = lista;
  else if (INSCRITOS[serie]) {
    // Se conserva lo anterior: una página que hoy no se lee no borra el dato.
    porSerie[serie] = Object.fromEntries(Object.entries(INSCRITOS[serie]).map(([nombre, rondas]) => [nombre, { nombre, rondas }]));
    sinTabla.push(`${serie} (se conserva)`);
  } else sinTabla.push(serie);
}

fs.writeFileSync(DESTINO, ficheroInscritos(porSerie));
console.log(`Inscritos: ${Object.keys(porSerie).length} series · sin tabla: ${sinTabla.join(", ") || "ninguna"}`);
