// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/carreraVerificada.js — la trayectoria, siempre de una tabla
//
//  Las trayectorias se escribieron a mano y fallaban demasiado: títulos que no
//  ganó (Hadjar «campeón de F2 2024», fue 2.º), años cambiados (Norris «MSA
//  Formula 2016», fue en 2015) y, en una de cada cuatro líneas de antes de 2020,
//  un campeonato que ese año no corrió. Ya no se escribe ninguna. Hay dos fuentes:
//    · nuestras clasificaciones archivadas, de 2020 en adelante
//      (trayectorias.auto.js, de scripts/generar-trayectorias.mjs);
//    · las tablas del artículo de Wikipedia de cada piloto, para lo anterior y
//      para las series que no archivamos (trayectoriasPrevias.auto.js, de
//      scripts/actualizar-trayectorias-previas.mjs).
//  Lo que no está en ninguna de las dos no se enseña.
// ════════════════════════════════════════════════════════════════════════════
import { mismaPersona, palabrasNombre } from "./nombres.js";

/** Cómo se llama cada serie archivada en la trayectoria. */
export const NOMBRE_SERIE = {
  f1: "Fórmula 1", f2: "Fórmula 2", f3: "Fórmula 3", frec: "FRECA", f1_academy: "F1 Academy",
  motogp: "MotoGP", moto2: "Moto2", moto3: "Moto3", rookies_cup: "Rookies Cup",
  indycar: "IndyCar", indynxt: "Indy NXT", nascar: "NASCAR Cup", xfinity: "NASCAR Xfinity", trucks: "NASCAR Truck Series",
  formula_e: "Fórmula E", super_formula: "Super Formula", supergt: "Super GT", dtm: "DTM",
  worldsbk: "WorldSBK", bsb: "BSB", motoamerica: "MotoAmerica", supercars: "Supercars", btcc: "BTCC",
  wrc: "WRC", mxgp: "MXGP", gtws: "GT World Challenge", porsche_cup: "Porsche Supercup",
  wec: "WEC", wec_hypercar: "WEC Hypercar", wec_gt3: "WEC LMGT3", imsa: "IMSA",
  elms_lmp2: "ELMS LMP2", elms_lmp3: "ELMS LMP3", elms_gt3: "ELMS LMGT3",
  asian_lms: "Asian LMS", asian_hypercar: "Asian LMS", asian_lmp2: "Asian LMS LMP2", asian_gt3: "Asian LMS GT3",
  f4_spain: "F4 España", f4_italy: "F4 Italia", f4_france: "F4 Francia", f4_gb: "F4 británica",
  f4_usa: "F4 EE. UU.", f4_japan: "F4 Japón", f4_brazil: "F4 Brasil", f4_australia: "F4 Australia",
  porsche_france: "Porsche Carrera Cup Francia", porsche_germany: "Porsche Carrera Cup Alemania",
  porsche_italy: "Porsche Carrera Cup Italia", porsche_gb: "Porsche Carrera Cup GB",
  porsche_asia: "Porsche Carrera Cup Asia", porsche_scandinavia: "Porsche Carrera Cup Escandinavia",
  porsche_northamerica: "Porsche Carrera Cup Norteamérica", porsche_australia: "Porsche Carrera Cup Australia",
};

// Una tabla nuestra, un título del palmarés y una línea del artículo pueden ser
// la misma temporada con otro nombre: «wec_hypercar», «WEC» y «WEC Hypercar».
const FAMILIAS = [
  [/^wec/i, "wec"], [/^imsa/i, "imsa"], [/^elms/i, "elms"], [/^asian( lms|_)/i, "asian"],
  [/^gt world challenge europe$/i, "gtws"], [/^(gt world challenge europe|blancpain gt series) sprint cup$/i, "gtwc_sprint"],
  [/^porsche carrera cup norteamérica/i, "porsche_northamerica"],
  [/^nascar (xfinity|nationwide|busch)$/i, "xfinity"], [/^indy (lights|nxt)$/i, "indynxt"],
  [/^v8 supercars$/i, "supercars"], [/^formula nippon$/i, "super_formula"], [/^f3 europea$/i, "f3_euro"],
];
const familiaDe = (serie) => FAMILIAS.find(([re]) => re.test(serie))?.[1] || serie.toLowerCase();
const mismaTemporada = (f, anio, serie) => f[0] === anio && familiaDe(f[1]) === familiaDe(serie);

/** ¿Está ya en nuestras tablas esta temporada del artículo? */
export const yaEnTablas = (trayectoria, [anio, serie]) => trayectoria.some((f) => mismaTemporada(f, anio, serie));

// Índice palabra → claves, uno por índice de trayectorias (se calcula una vez).
const PALABRAS = new WeakMap();
function palabrasDe(indice) {
  if (!PALABRAS.has(indice)) {
    const m = new Map();
    for (const k of Object.keys(indice)) for (const p of k.split(" ")) (m.get(p) || m.set(p, []).get(p)).push(k);
    PALABRAS.set(indice, m);
  }
  return PALABRAS.get(indice);
}

/**
 * Las temporadas de un piloto en uno de los dos índices: une las entradas de
 * todas las formas en que aparece su nombre («Kimi Antonelli», «Andrea Kimi
 * Antonelli»).
 */
export function trayectoriaDe(indice, ...nombres) {
  const buscados = nombres.filter(Boolean);
  if (!indice || !buscados.length) return [];
  // Solo se comparan las entradas que comparten alguna palabra con el nombre.
  const porPalabra = palabrasDe(indice);
  const candidatas = new Set(buscados.flatMap((n) => palabrasNombre(n).flatMap((p) => porPalabra.get(p) || [])));
  const claves = [...candidatas].filter((k) => buscados.some((n) => mismaPersona(n, indice[k].n)));
  const vistas = new Set();
  return claves.flatMap((k) => indice[k].t)
    .filter((f) => { const id = `${f[0]}|${f[1]}`; if (vistas.has(id)) return false; vistas.add(id); return true; })
    .sort((a, b) => a[0] - b[0]);
}

/**
 * «Campeón 🏆 · 300 pts · 5 victorias» / «6.º · 113 pts · 2 victorias».
 * El último dato de la línea dice si no es una temporada terminada: "p", una
 * prueba suelta (Macao, Le Mans), que se gana pero no hace campeón a nadie; "c",
 * una clasificación en curso, donde ir primero tampoco.
 */
export function textoDeTemporada([, , pos, pts, wins, , tipo]) {
  if (tipo === "p") return pos === 1 ? "Ganador" : `${pos}.º`;
  return [
    pos === 1 && tipo !== "c" ? "Campeón 🏆" : pos != null && `${pos}.º`,
    pts != null && `${pts} pts`,
    wins > 0 && `${wins} ${wins === 1 ? "victoria" : "victorias"}`,
  ].filter(Boolean).join(" · ");
}

const linea = (f) => ({
  year: f[0], series: NOMBRE_SERIE[f[1]] || f[1], team: f[5], badge: textoDeTemporada(f),
  campeon: f[2] === 1 && !f[6], enCurso: f[6] === "c",
});

/**
 * La trayectoria que enseña la ficha.
 * @param {Array} tablas      sus temporadas en nuestras tablas: las archivadas
 *                            (trayectoriaDe) y la de ahora (temporadaEnTabla)
 * @param {Array} [previas]   las de su artículo (trayectoriaDe sobre PREVIAS)
 * @param {Array} [titulos]   los del palmarés (titulosDe): el que no tenga su
 *                            temporada en ninguna tabla (IMSA 2022) entra solo.
 *                            El de GT World Challenge puede estar ya como el de
 *                            una de sus copas («… Europe Sprint Cup»)
 * @param {object} [inscrita] la línea de la parrilla del año que viene
 */
export function carreraVerificada(tablas, previas = [], titulos = [], inscrita = null) {
  const filas = [...previas.filter((f) => !yaEnTablas(tablas, f)), ...tablas];
  const esta = (t, y) => filas.some((f) => mismaTemporada(f, y, t.clave)
    || (f[0] === y && f[2] === 1 && !f[6] && f[1].startsWith(`${t.serie} `)));
  const sueltos = titulos.flatMap((t) => t.anios.filter((y) => !esta(t, y))
    .map((y) => [y, t.serie, 1, null, 0, ""]));
  return [...[...filas, ...sueltos].map(linea), ...(inscrita ? [inscrita] : [])].sort((a, b) => a.year - b.year);
}
