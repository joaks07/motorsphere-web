// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/fichas-circuitos.js — leer los datos de la ficha técnica
//
//  Lógica sin red de actualizar-fichas-circuitos.mjs. Calendario: la tabla de
//  cada artículo de temporada. Datos técnicos: el recuadro de cada circuito.
// ════════════════════════════════════════════════════════════════════════════
import { rejillaDeTabla } from "./comprobar-standings.mjs";
import { paginaDelAnio } from "./standings-fuentes.js";

export { paginaDelAnio };

// ── Temporadas ──────────────────────────────────────────────────────────────


const PAGINAS_PROPIAS = {
  f1: "2026 Formula One World Championship",
  nascar: "2026 NASCAR Cup Series",
  xfinity: "2026 NASCAR O'Reilly Auto Parts Series",
  trucks: "2026 NASCAR Craftsman Truck Series",
  elms: "2026 European Le Mans Series",
  asian_lms: "2025–26 Asian Le Mans Series",
  wec: "2026 FIA World Endurance Championship",
};
// Comparten artículo con la serie madre: la cita es una sola.
const SUBCAMPEONATOS = ["wec_hypercar", "wec_gt3", "elms_lmp2", "elms_lmp3", "elms_gt3", "asian_hypercar", "asian_lmp2", "asian_gt3"];

/** @returns {Record<string,string>} serie → artículo de esa temporada */
export function paginasDeTemporada(fuentes, anio) {
  const paginas = { ...Object.fromEntries(Object.entries(fuentes).map(([k, v]) => [k, v[0].pagina])), ...PAGINAS_PROPIAS };
  for (const k of SUBCAMPEONATOS) delete paginas[k];
  return Object.fromEntries(Object.entries(paginas).map(([k, p]) => [k, paginaDelAnio(p, anio)]));
}

// ── Calendario ──────────────────────────────────────────────────────────────

const MES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/**
 * @param {string} texto  «5–7 June», «March 8», «3–4 May 2026»
 * @param {(mes:number)=>number} anioDefecto  para las celdas sin año
 * @returns {string|null} el último día, que es el de la carrera principal
 */
export function fechaDeCalendario(texto, anioDefecto) {
  const t = texto.replace(/\[[^\]]*\]/g, " ").replace(/\(.*?\)/g, " ");
  const anio = +(t.match(/\b(20\d\d)\b/g)?.at(-1) || 0);
  const pares = [...t.matchAll(/(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})|([A-Za-z]{3,9})\s+(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?/g)]
    .map((m) => {
      const mes = MES[(m[2] || m[3] || "").slice(0, 3).toLowerCase()];
      const dia = +(m[5] || m[1] || m[4]);
      return mes && dia ? { mes, dia } : null;
    }).filter(Boolean);
  if (!pares.length) return null;
  const { mes, dia } = pares.at(-1);
  const a = anio || anioDefecto(mes);
  return `${a}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

const descodifica = (t) => t.replace(/&#0?39;/g, "'").replace(/&amp;/g, "&");

/**
 * Las citas de un artículo de temporada: la primera tabla con circuito y fecha.
 * `evento` es el nombre de la carrera si la tabla lo trae («Australian Grand
 * Prix», «Daytona 500»); el calendario de la app lo usa como título.
 * @returns {Array<{titulos:string[], nombre:string, fecha:string, evento?:string}>}
 */
export function citasDeTemporada(html, anioDefecto) {
  for (const m of html.matchAll(/<table[\s\S]*?<\/table>/g)) {
    const tabla = m[0];
    if (!/wikitable/.test(tabla.slice(0, 200))) continue;
    const filasHtml = [...tabla.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)];
    const rejilla = rejillaDeTabla(tabla);
    const citas = [];
    let colC = -1, colF = -1, colE = -1;
    // Con rowspan, la fila no trae la celda heredada: vale el último circuito visto.
    let ultimos = [];
    for (let nf = 0; nf < rejilla.length; nf++) {
      const textos = rejilla[nf].map((c) => c.texto);
      if (colC === -1) {
        // Un rally no tiene circuito: va su sede («Rally headquarters», WRC).
        const c = textos.findIndex((x) => /^(circuit|track|venue|circuit name|location|circuit\/location|circuits?\b|grand prix|rally headquarters|headquarters)/i.test(x));
        // Sin columna «Date», la fecha va en la carrera: F2 tiene «Sprint race» y
        // «Feature race», y F1 Academy o DTM, «Race 1» y «Race 2». Vale la última.
        // Con inicio y fin (un rally dura cuatro días) vale el fin, como el
        // domingo de un Gran Premio.
        let f = textos.findIndex((x) => /^(finish|end) date/i.test(x));
        if (f < 0) f = textos.findIndex((x) => /\bdates?\b/i.test(x));
        if (f < 0) f = textos.findLastIndex((x) => /^(feature race|race 2|race 1|main race|sunday|race)\b/i.test(x));
        if (c >= 0 && f >= 0) {
          colC = textos.findIndex((x) => /^(circuit|track|venue)/i.test(x)); if (colC < 0) colC = c; colF = f;
          colE = textos.findIndex((x, i) => i !== colC && /^(grand prix|race title|race name|race|event|round name|name|rally)$/i.test(x));
        }
        continue;
      }
      const celda = rejilla[nf][colC];
      const fecha = fechaDeCalendario(textos[colF] || "", anioDefecto);
      if (!celda?.texto || !fecha) continue;
      const enlaces = [...(filasHtml[nf]?.[1] || "").matchAll(/<a[^>]*title="([^"]+)"[^>]*>([^<]*)<\/a>/g)]
        .map((e) => ({ titulo: descodifica(e[1]), texto: e[2].trim() }))
        .filter((e) => e.texto && celda.texto.includes(e.texto));
      if (enlaces.length) ultimos = enlaces.map((e) => e.titulo);
      const evento = colE >= 0 ? (rejilla[nf][colE]?.texto || "").replace(/[[^]]*]/g, "").trim() : "";
      if (ultimos.length) citas.push({ titulos: ultimos, nombre: celda.texto.slice(0, 50), fecha, ...(evento ? { evento: evento.slice(0, 60) } : {}) });
    }
    if (citas.length) return citas;
  }
  return [];
}

/** Dos artículos cubren dos fichas nuestras: se decide por la serie. */
export function circuitoDeLaSerie(ids, serie) {
  if (ids.length === 1) return ids[0];
  if (ids.includes("le-mans-bugatti")) return /^(motogp|moto2|moto3|rookies_cup|f4_|porsche_france|bsb|worldsbk)/.test(serie) ? "le-mans-bugatti" : "sarthe";
  if (ids.includes("nurburgring-gp")) return "nurburgring-gp";
  return ids[0];
}

/** Dos carreras del mismo fin de semana cuentan como una cita, con la última fecha. */
export function juntarCitas(lista) {
  const salida = [];
  for (const c of [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const ultima = salida.findLast((x) => x.serie === c.serie);
    if (ultima && (new Date(c.fecha) - new Date(ultima.fecha)) / 86400000 <= 2) { ultima.fecha = c.fecha; continue; }
    salida.push({ ...c });
  }
  return salida;
}

/**
 * Reparte las citas leídas entre nuestros circuitos.
 * @param {Array<{serie:string, titulos:string[], nombre:string, fecha:string}>} citas
 * @param {Map<string,string>} destinos  título enlazado → artículo real, ya sin redirecciones
 * @param {Record<string,{articulo?:string}>} fichas
 * @returns {{carreras: Record<string,Array<{serie:string,fecha:string}>>, sinCircuito: Record<string,number>}}
 */
export function repartirCitas(citas, destinos, fichas) {
  const porArticulo = new Map();
  for (const [id, f] of Object.entries(fichas)) {
    if (f.articulo) porArticulo.set(f.articulo, [...(porArticulo.get(f.articulo) || []), id]);
  }
  const brutas = {}, sinCircuito = {};
  for (const c of citas) {
    const articulo = c.titulos.map((t) => destinos.get(t) ?? t).find((t) => porArticulo.has(t));
    if (!articulo) { sinCircuito[c.nombre] = (sinCircuito[c.nombre] || 0) + 1; continue; }
    const id = circuitoDeLaSerie(porArticulo.get(articulo), c.serie);
    (brutas[id] ||= []).push({ serie: c.serie, fecha: c.fecha });
  }
  const carreras = {};
  for (const [id, lista] of Object.entries(brutas)) {
    const vistas = new Set();
    carreras[id] = juntarCitas(lista.filter((c) => {
      const k = `${c.serie}|${c.fecha}`;
      if (vistas.has(k)) return false;
      vistas.add(k);
      return true;
    }));
  }
  return { carreras, sinCircuito };
}

// ── Recuadro del circuito ───────────────────────────────────────────────────

const limpia = (h) => h.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<sup[\s\S]*?<\/sup>/g, "").replace(/<br\s*\/?>/g, " ").replace(/<[^>]*>/g, "")
  .replace(/&#160;|&nbsp;/g, " ").replace(/&#91;|&#93;/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

/** @returns {{apertura?:string, web?:string, variantes:Array<object>}|null} */
export function leerRecuadro(html) {
  // Sin cortar en el primer </table>: algunos recuadros llevan una tabla dentro
  // (el selector de mapa) y todo lo de después se perdía.
  const inicio = html.search(/<table[^>]*infobox/);
  if (inicio < 0) return null;
  const filas = [...html.slice(inicio).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]);
  const datos = { variantes: [] };
  let actual = null;
  for (const f of filas) {
    const cab = f.match(/<th[^>]*class="[^"]*infobox-label[^"]*"[^>]*>([\s\S]*?)<\/th>/);
    const val = f.match(/<td[^>]*class="[^"]*infobox-data[^"]*"[^>]*>([\s\S]*?)<\/td>/);
    if (cab && val) {
      const k = limpia(cab[1]).toLowerCase();
      const v = limpia(val[1]);
      if (actual && /^length/.test(k)) actual.km = parseFloat((v.match(/([\d.,]+)\s*km/) || [])[1]?.replace(",", ".")) || null;
      else if (actual && /^turns/.test(k)) actual.curvas = parseInt(v, 10) || null;
      else if (actual && /lap record/.test(k)) actual.record = v.slice(0, 90);
      else if (/^opened/.test(k)) datos.apertura = v;
      else if (/^website/.test(k)) datos.web = val[1].match(/href="(https?:[^"]+)"/)?.[1] || v;
      continue;
    }
    const encabezado = f.match(/<t[hd][^>]*class="[^"]*infobox-(?:header|subheader)[^"]*"[^>]*>([\s\S]*?)<\/t[hd]>/);
    if (encabezado) {
      const texto = limpia(encabezado[1]);
      const anios = texto.match(/\(?\b(\d{4})\s*[–-]\s*(present|\d{4})\b\)?/i);
      actual = {
        nombre: texto.replace(/\s*\(.*$/, "").trim() || texto,
        desde: anios ? +anios[1] : null,
        hasta: anios ? (/present/i.test(anios[2]) ? null : +anios[2]) : undefined,
      };
      datos.variantes.push(actual);
    }
  }
  datos.variantes = datos.variantes.filter((v) => v.km);
  return datos;
}

/** «1:18.750, Lando Norris, McLaren MCL39, 2025, F1» → «1:18.750 — Norris (2025)». */
export function leerRecord(texto) {
  const tiempo = texto?.match(/^\d+:\d{2}\.\d+|^\d{2}\.\d+/)?.[0];
  const m = texto?.match(/([^,()]+),\s*[^,()]+,\s*((?:19|20)\d\d)/);
  if (!tiempo || !m) return null;
  return `${tiempo} — ${m[1].trim().split(/\s+/).at(-1)} (${m[2]})`;
}

/** «April 3, 1950 (1950-04-03)» → «1950-04-03»; sin fecha completa, el año. */
export function leerApertura(texto) {
  if (!texto) return null;
  return texto.match(/\((\d{4}(?:-\d{2}){0,2})\)/)?.[1] || texto.match(/\b(1[89]\d\d|20\d\d)\b/)?.[1] || null;
}

export const normalizarWeb = (w) => {
  if (!w) return null;
  const u = /^https?:/i.test(w) ? w : `https://${w.replace(/^\/\//, "")}`;
  return u.replace(/^http:/i, "https:").replace(/\/$/, "");
};

// El artículo cubre dos fichas nuestras: de sus variantes, solo las de cada una.
const FILTRO_VARIANTES = {
  "nurburgring-nordschleife": /nordschleife/i,
  "nurburgring-gp": /gp|grand prix|sprint|strecke/i,
  "le-mans-bugatti": /bugatti/i,
  sarthe: /sarthe|24 heures|mans/i,
};
// Sin dato propio en el recuadro, porque el artículo es de los dos circuitos.
const APERTURA = { "nurburgring-nordschleife": "1927-06-18", "nurburgring-gp": "1984-05-12" };
const SIN_APERTURA = new Set(["le-mans-bugatti"]);

/**
 * Aplica un recuadro sobre la ficha. Lo que el recuadro no trae se conserva: el
 * trazado, las citas y la web se comprobaron aparte.
 * @param {string} id
 * @param {object} ficha
 * @param {object} recuadro  lo que devuelve leerRecuadro
 * @param {(variantes:Array<object>)=>object|null} varianteActual  la de hoy, para el récord
 */
export function aplicarRecuadro(id, ficha, recuadro, varianteActual) {
  const conRecord = recuadro.variantes.filter((v) => !FILTRO_VARIANTES[id] || FILTRO_VARIANTES[id].test(v.nombre));
  const variantes = conRecord
    .map(({ nombre, km, curvas, desde, hasta }) => ({ nombre, km, ...(curvas ? { curvas } : {}), ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) }))
    .sort((a, b) => (a.hasta ? 1 : 0) - (b.hasta ? 1 : 0));
  const apertura = SIN_APERTURA.has(id) ? null : APERTURA[id] || leerApertura(recuadro.apertura) || ficha.apertura || null;
  const record = leerRecord(varianteActual(conRecord)?.record) || ficha.record;
  const { apertura: _, variantes: __, record: ___, ...resto } = ficha;
  return {
    ...(apertura ? { apertura } : {}),
    ...resto,
    ...(!ficha.web && recuadro.web ? { web: normalizarWeb(recuadro.web) } : {}),
    ...(variantes.length ? { variantes } : ficha.variantes ? { variantes: ficha.variantes } : {}),
    ...(record ? { record } : {}),
  };
}

// ── Procedencia de los diagramas ────────────────────────────────────────────

/**
 * Lo que obliga a leer la ficha de un diagrama. Una licencia libre no basta: un
 * autor puede declarar obra propia un calco del plano de formula1.com, y no
 * puede licenciar lo que no es suyo.
 * @param {string} texto  wikitexto de la página del fichero
 * @param {string[]} [categorias]
 * @returns {string[]}
 */
export function senalesDeProcedencia(texto, categorias = []) {
  const señales = [];
  const fuente = texto.match(/\|\s*source\s*=\s*([^\n]*)/i)?.[1] || "";
  const web = fuente.match(/https?:\/\/[^\s\]|]+/)?.[0];
  if (web && !/wikimedia|wikipedia|openstreetmap|flickr|geograph/i.test(web)) señales.push(`fuente web: ${web.slice(0, 60)}`);
  if (/formula1\.com|fia\.com|official (map|layout|track|images?)|plano oficial|mapa oficial|from the (official|circuit)|courtesy|official website|masterplan/i.test(texto)) señales.push("menciona una fuente oficial");
  if (/google (maps|earth)|bing maps|apple maps|maps\.google/i.test(texto)) señales.push("menciona un mapa comercial");
  if (!/\{\{\s*own\b|own work|self-?made|\{\{\s*self\b|\{\{\s*PD-self|\{\{\s*PD-user|trabajo propio|eigenes werk|derivative|derived from|based on|\{\{\s*derived|created\}\}/i.test(texto)) señales.push("no declara procedencia");
  for (const c of categorias) if (/deletion|copyright|no permission|no source|no license|fair use|non-free/i.test(c)) señales.push(c.slice(9, 60));
  return señales;
}

/** Ya leídos a mano: señal sin consecuencias, y por qué. */
export const TRAZADOS_REVISADOS = {
  "Bahrain International Circuit--Grand Prix Layout.svg": "Google Earth, solo para un óvalo que este dibujo no incluye",
  "Albert Park Circuit 2021.svg": "derivado de otro fichero de Commons",
  "Spielberg bare map numbers contextless 2021 corner names.svg": "derivado de una imagen de Planet Labs con CC BY-SA",
  "Hungaroring2026.svg": "obra propia, CC0",
  "Motorland Aragón FIA.svg": "plantilla de autor de Willtron, sin fuente externa",
  "Charlotte Motor Speedway 2024.svg": "obra propia",
  "Watkins Glen International Long Circuit 2024.svg": "obra propia",
  "Circuit de la Sarthe v2.png": "actualización de un fichero de Willag",
  "Nürburgring - Grand-Prix-Strecke.svg": "obra propia, dominio público",
  "EuroSpeedway Lausitz map.svg": "derivado de OpenStreetMap, con su crédito",
  "Mount Panorama street racing circuit in Australia.svg": "obra propia",
  "Circuito Permanente del Jarama.svg": "Google Earth, solo para comentar un tramo desaparecido",
  "Oulton Park Circuit Map 2013.svg": "derivado de un fichero del mismo autor",
};

// ── Fichero generado ────────────────────────────────────────────────────────

const CABECERA = `// GENERADO por scripts/actualizar-fichas-circuitos.mjs. Pesa, así que se carga
// solo al abrir una ficha.
//
//  · apertura, variantes, récord, web: recuadro del artículo de cada circuito.
//  · carreras: calendario del artículo de temporada de cada campeonato.
//  · trazado: diagrama de Commons con su procedencia revisada, o dibujo propio
//    sobre datos de OpenStreetMap. El crédito es obligatorio.
`;

/** Una línea por circuito: los cambios se revisan bien en un diff. */
export function ficheroDeFichas(fichas, nombresSerie) {
  return `${CABECERA}export const FICHAS_CIRCUITOS = {
${Object.entries(fichas).map(([id, f]) => `  ${JSON.stringify(id)}: ${JSON.stringify(f)},`).join("\n")}
};

export const NOMBRES_SERIE = ${JSON.stringify(nombresSerie, null, 1).replace(/\n\s*/g, " ")};
`;
}
